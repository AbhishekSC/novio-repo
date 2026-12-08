import Database from '@ioc:Adonis/Lucid/Database';
import KafkaOutboxService from 'App/Services/KafkaOutboxService';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import BookingTransaction, {
  BookingTransactionStatusEnum,
  BookingStatusEnum,
  BookingTransactionMetaType,
  PaymentCancellationTypeEnum,
} from 'App/Models/BookingTransaction';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import CoinsManagementService from './CoinsManagementService';
import RewardServiceBurnClient from '../RewardServiceBurnClient';
import BookingsPaymentService from './BookingsPaymentService';
import BookingTimelineService from './BookingTimelineService';
import { BookingTimelineEventTypeEnum, BookingTimelineEventSourceEnum } from 'Contracts/enums/OnArrival';
import OnArrivalOutboundWebhookQueue from 'App/Queues/OnArrivalOutboundWebhookQueue';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import NotFoundException from 'App/Exceptions/NotFoundException';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { DateTime } from 'luxon';
import { OnArrivalPaymentStatusEnum, PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';
import { BookingPaymentCallbackEventTypeEnum } from 'App/Kafka/Producers/RewardServiceBookingPaymentCallbackProducer';

class PaymentCallbackService {
  // New single entry point for AirpayService/PayuService's gateway webhook
  // handlers — BookingTransaction now lives in novio-reward-service, not
  // here, so the old direct handlePaymentSuccess/Failure/Timeout calls can no
  // longer find anything locally for a reward-service-owned booking. This
  // dispatches to the right place: the local methods below for a genuinely
  // local (pre-migration) BookingTransaction row if one somehow still exists,
  // otherwise a durable Kafka event carrying paymentTransaction.bookingTransactionId
  // (set at payment-initiation time by the payment-gateway bridge) for
  // reward-service's own consumer to process.
  public async dispatchFlightBookingCallback(
    paymentTransaction: PaymentTransaction,
    eventType: BookingPaymentCallbackEventTypeEnum,
    failureReason?: string,
    rrn?: string,
  ): Promise<void> {
    const bookingTransaction = await BookingTransaction.query()
      .where('transactionId', paymentTransaction.id)
      .first();

    if (bookingTransaction) {
      switch (eventType) {
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_SUCCESS:
          return this.handlePaymentSuccess(bookingTransaction.id);
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_FAILURE:
          return this.handlePaymentFailure(bookingTransaction.id, failureReason);
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_TIMEOUT:
          return this.handlePaymentTimeout(bookingTransaction.id);
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_REFUND_INITIATED:
          return this.handlePaymentRefundInitiated(bookingTransaction.id, failureReason);
      }
    }

    if (!paymentTransaction.bookingTransactionId) {
      console.error(
        `[dispatchFlightBookingCallback] No local or remote booking reference for PaymentTransaction ${paymentTransaction.id}`,
      );
      return;
    }

    const outboxEvent = await KafkaOutboxService.enqueueBookingPaymentCallback({
      bookingTransactionId: paymentTransaction.bookingTransactionId,
      eventType,
      failureReason,
      rrn,
    });
    await KafkaOutboxService.tryPublish(outboxEvent);
  }
  private populatePaymentGatewayColumns(bookingTransaction: BookingTransaction): void {
    const rrn = bookingTransaction.getPaymentGatewayRRN();

    if (rrn) {
      bookingTransaction.rrn = rrn;
    }
  }

  private getPaymentGateway(bookingTransaction: BookingTransaction): PaymentGatewayEnum {
    return bookingTransaction.paymentTransaction?.paymentGateway ?? PaymentGatewayEnum.AIRPAY;
  }

  private getGatewayResponseCode(bookingTransaction: BookingTransaction): string | undefined {
    const paymentGateway = this.getPaymentGateway(bookingTransaction);
    if (paymentGateway === PaymentGatewayEnum.PAYU) {
      return bookingTransaction.paymentTransaction?.meta?.payuCallbackResponse?.status;
    }
    return bookingTransaction.paymentTransaction?.meta?.transactionCallbackResponse?.TRANSACTIONSTATUS as
      | string
      | undefined;
  }

  public async handlePaymentSuccess(bookingTransactionId: number): Promise<void> {
    const startTime = process.hrtime.bigint();
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .preload('customer')
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      if (
        [BookingTransactionStatusEnum.PAYMENT_SUCCESS, BookingTransactionStatusEnum.SUCCESS].includes(
          bookingTransaction.transactionStatus,
        )
      ) {
        await trx.rollback();
        return;
      }

      if (
        bookingTransaction.paymentTransaction &&
        bookingTransaction.paymentTransaction.transactionStatus !== PaymentTransactionStatusEnum.SUCCESS
      ) {
        throw new UnProcessableException('Payment not successful');
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;

      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction);
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.PAYMENT_SUCCESS; // Awaiting OnArrival confirmation
      bookingTransaction.bookingStatus = BookingStatusEnum.PAYMENT_SUCCESS;
      bookingTransaction.meta = {
        ...meta,
        paymentSuccessAt: new Date().toISOString(),
      } as BookingTransactionMetaType;

      await bookingTransaction.useTransaction(trx).save();

      // Record timeline event for payment success
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.PAYMENT_SUCCESS,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          rewardsTransactionStatus: rewardsTransactionId
            ? await this.getRewardsTransactionStatus(rewardsTransactionId)
            : undefined,
          previousStatus,
          previousBookingStatus,
          eventData: {
            transactionId: bookingTransaction.paymentTransaction?.orderId,
          },
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      // Coin-ledger hold->spent conversion has migrated to novio-reward-service.
      // Written to the transactional outbox in the SAME transaction as the
      // booking status above, instead of calling RewardServiceBurnClient.convertHoldToSpent()
      // directly after commit — closes the same dual-write gap that was found
      // and fixed in the voucher-assignment-trigger flow: a direct call here
      // could fail silently right after the booking status already committed,
      // with nothing durable recording that "convert to spent" still needs to
      // happen until the next reconciliation sweep. onarrival:reconcile-coin-transitions
      // stays in place as the backstop for genuine Kafka-level failures.
      let burnCompletionOutboxEvent: Awaited<ReturnType<typeof KafkaOutboxService.enqueueBurnCompletionTrigger>> | null =
        null;
      if (rewardsTransactionId) {
        burnCompletionOutboxEvent = await KafkaOutboxService.enqueueBurnCompletionTrigger(
          trx,
          bookingTransaction.transactionId,
          { rewardsTransactionId },
        );
      }

      await trx.commit();

      if (burnCompletionOutboxEvent) {
        await KafkaOutboxService.tryPublish(burnCompletionOutboxEvent);
      }

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_SUCCESS,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        response: {
          customerId: bookingTransaction.customerId,
          customerCode: bookingTransaction.customer?.code,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          coinsRedeemed: bookingTransaction.coinsRedeemed,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });

      // Rewards-transaction before/after balance bookkeeping now lives
      // entirely on reward-service's own RewardsTransaction row — nothing
      // left to update locally.

      const paymentMode = bookingTransaction.getResolvedPaymentMode();
      const gatewayResponseCode = this.getGatewayResponseCode(bookingTransaction);
      const rrn = bookingTransaction.getPaymentGatewayRRN() || undefined;

      let earnedCampaigns = meta.earnedCampaigns ?? meta.appliedCampaigns;
      if (!earnedCampaigns || earnedCampaigns.length === 0) {
        earnedCampaigns = await BookingsPaymentService.calculateEarnedCampaigns(
          bookingTransaction.customerId,
          bookingTransaction.id,
        );
      }

      await OnArrivalOutboundWebhookQueue.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: OnArrivalPaymentStatusEnum.PAYMENT_SUCCESSFUL,
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          paymentMode,
          userId: bookingTransaction.customer.code,
          currency: 'INR',
          payedAt: DateTime.now().toISO(),
          createdAt: bookingTransaction.createdAt.toISO() || '',
          gatewayResponseCode,
          utr: bookingTransaction.getResolvedUtr(),
          rrn,
          earnedCampaigns,
          metadata: {
            transactionStatus: bookingTransaction.transactionStatus,
            bookingStatus: bookingTransaction.bookingStatus,
            onArrivalOrderId: bookingTransaction.onArrivalOrderId,
            onArrivalTransactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
          },
        },
        bookingTransaction.customerId,
      );
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_SUCCESS,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handlePaymentFailure(bookingTransactionId: number, failureReason?: string): Promise<void> {
    const startTime = process.hrtime.bigint();
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .preload('customer')
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      // Idempotency check - skip if already processed
      if (
        bookingTransaction.transactionStatus === BookingTransactionStatusEnum.FAILED ||
        bookingTransaction.transactionStatus === BookingTransactionStatusEnum.PAYMENT_SUCCESS ||
        bookingTransaction.transactionStatus === BookingTransactionStatusEnum.SUCCESS
      ) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;

      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction);
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.FAILED;
      bookingTransaction.bookingStatus = BookingStatusEnum.CANCELLED;
      bookingTransaction.meta = {
        ...meta,
        paymentFailedAt: new Date().toISOString(),
        failureReason,
      } as BookingTransactionMetaType;

      await bookingTransaction.useTransaction(trx).save();

      // Record timeline event for payment failure
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.PAYMENT_FAILED,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          previousStatus,
          previousBookingStatus,
          eventData: {
            failureReason,
          },
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_FAILURE,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        response: {
          customerId: bookingTransaction.customerId,
          customerCode: bookingTransaction.customer?.code,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          coinsRedeemed: bookingTransaction.coinsRedeemed,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
          failureReason,
        },
      });

      // Release HOLD coins back to BALANCE on reward-service's side. The
      // booking's own FAILED/CANCELLED status is already durably committed
      // above — a failure here is caught, logged, and left for the
      // reconciliation sweep to retry; safe to repeat since reward-service's
      // cancelRewardTransaction() is idempotent (a no-op once already FAILED).
      if (rewardsTransactionId) {
        try {
          await RewardServiceBurnClient.cancel(rewardsTransactionId);
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_FAILURE,
            status: 'error',
            payload: { bookingTransactionId, rewardsTransactionId },
            error: { message: `releaseHoldCoins failed, will be retried by reconciliation sweep: ${error instanceof Error ? error.message : String(error)}` },
          });
        }
      }

      await CoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'PAYMENT_FAILED');

      const paymentMode = bookingTransaction.getResolvedPaymentMode();
      const gatewayResponseCode = this.getGatewayResponseCode(bookingTransaction);

      await OnArrivalOutboundWebhookQueue.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: OnArrivalPaymentStatusEnum.PAYMENT_FAILED,
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          paymentMode,
          userId: bookingTransaction.customer.code,
          currency: 'INR',
          createdAt: bookingTransaction.createdAt.toISO() || '',
          gatewayResponseCode,
          utr: bookingTransaction.getResolvedUtr(),
          failureReason,
          metadata: {
            transactionStatus: bookingTransaction.transactionStatus,
            bookingStatus: bookingTransaction.bookingStatus,
            failureReason,
            onArrivalOrderId: bookingTransaction.onArrivalOrderId,
            onArrivalTransactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
          },
        },
        bookingTransaction.customerId,
      );
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_FAILURE,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  /**
   * Marks a flight booking as fully refunded - used when the payment must not be treated as
   * successful even though the gateway confirmed it (e.g. a delayed webhook, or a manual push via
   * payment:initiate-manual-refund). Not for OnArrival-initiated cancellations of an already
   * CONFIRMED booking - those go through BookingRefundService.initiateRefund instead.
   */
  public async handlePaymentRefundInitiated(bookingTransactionId: number, refundReason?: string): Promise<void> {
    const startTime = process.hrtime.bigint();
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .preload('customer')
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      // Idempotency check - skip if a refund is already in progress or complete
      if (
        [BookingTransactionStatusEnum.REFUND_INITIATED, BookingTransactionStatusEnum.REFUNDED].includes(
          bookingTransaction.transactionStatus,
        )
      ) {
        await trx.rollback();
        return;
      }

      if (bookingTransaction.transactionStatus === BookingTransactionStatusEnum.SUCCESS) {
        await trx.rollback();
        throw new UnProcessableException(
          'Booking is already confirmed by OnArrival - use BookingRefundService.initiateRefund instead',
        );
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      const shouldReleaseHold = bookingTransaction.transactionStatus === BookingTransactionStatusEnum.INITIATED;

      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction);
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.REFUND_INITIATED;
      bookingTransaction.bookingStatus = BookingStatusEnum.CANCELLED;
      bookingTransaction.meta = {
        ...meta,
        refundInitiatedAt: new Date().toISOString(),
        refundReason,
      } as BookingTransactionMetaType;

      await bookingTransaction.useTransaction(trx).save();

      // Record timeline event for refund initiation
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.REFUND_INITIATED,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          previousStatus,
          previousBookingStatus,
          eventData: {
            refund: { refundReason },
          },
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_REFUND_INITIATED,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        response: {
          customerId: bookingTransaction.customerId,
          customerCode: bookingTransaction.customer?.code,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          coinsRedeemed: bookingTransaction.coinsRedeemed,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
          refundReason,
        },
      });

      // Release HOLD coins back to BALANCE on reward-service's side, if they
      // haven't been released already (e.g. by a prior payment failure) —
      // same idempotent-retry shape as handlePaymentFailure above.
      if (rewardsTransactionId && shouldReleaseHold) {
        try {
          await RewardServiceBurnClient.cancel(rewardsTransactionId);
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_REFUND_INITIATED,
            status: 'error',
            payload: { bookingTransactionId, rewardsTransactionId },
            error: { message: `releaseHoldCoins failed, will be retried by reconciliation sweep: ${error instanceof Error ? error.message : String(error)}` },
          });
        }
      }

      await CoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'FULL_REFUND');

      const paymentMode = bookingTransaction.getResolvedPaymentMode();
      const gatewayResponseCode = this.getGatewayResponseCode(bookingTransaction);

      await OnArrivalOutboundWebhookQueue.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: OnArrivalPaymentStatusEnum.REFUND_INITIATED,
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          paymentMode,
          userId: bookingTransaction.customer.code,
          currency: 'INR',
          createdAt: bookingTransaction.createdAt.toISO() || '',
          gatewayResponseCode,
          utr: bookingTransaction.getResolvedUtr(),
          failureReason: refundReason,
          metadata: {
            transactionStatus: bookingTransaction.transactionStatus,
            bookingStatus: bookingTransaction.bookingStatus,
            refundReason,
            onArrivalOrderId: bookingTransaction.onArrivalOrderId,
            onArrivalTransactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
          },
        },
        bookingTransaction.customerId,
      );
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_REFUND_INITIATED,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handlePaymentTimeout(bookingTransactionId: number): Promise<void> {
    const startTime = process.hrtime.bigint();
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .preload('customer')
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      // Idempotency check
      if (
        bookingTransaction.transactionStatus === BookingTransactionStatusEnum.CANCELLED ||
        bookingTransaction.transactionStatus === BookingTransactionStatusEnum.PAYMENT_SUCCESS ||
        bookingTransaction.transactionStatus === BookingTransactionStatusEnum.SUCCESS
      ) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;

      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction);
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.CANCELLED;
      bookingTransaction.bookingStatus = BookingStatusEnum.CANCELLED;
      bookingTransaction.paymentCancellationType = PaymentCancellationTypeEnum.PAYMENT_TIMEOUT;
      bookingTransaction.meta = {
        ...meta,
        paymentCancelledAt: new Date().toISOString(),
        paymentTimeoutAt: new Date().toISOString(),
        timeoutReason: 'Payment timeout - transaction cancelled',
      } as BookingTransactionMetaType;

      await bookingTransaction.useTransaction(trx).save();

      // Record timeline event for payment timeout
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.PAYMENT_TIMEOUT,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          previousStatus,
          previousBookingStatus,
          remarks: 'Payment timeout',
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_TIMEOUT,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        response: {
          customerId: bookingTransaction.customerId,
          customerCode: bookingTransaction.customer?.code,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          coinsRedeemed: bookingTransaction.coinsRedeemed,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });

      // Release HOLD coins back to BALANCE on reward-service's side — same
      // idempotent-retry shape as handlePaymentFailure above.
      if (rewardsTransactionId) {
        try {
          await RewardServiceBurnClient.cancel(rewardsTransactionId);
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_TIMEOUT,
            status: 'error',
            payload: { bookingTransactionId, rewardsTransactionId },
            error: { message: `releaseHoldCoins failed, will be retried by reconciliation sweep: ${error instanceof Error ? error.message : String(error)}` },
          });
        }
      }

      await CoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'PAYMENT_TIMEOUT');

      const paymentMode = bookingTransaction.getResolvedPaymentMode();
      const gatewayResponseCode = this.getGatewayResponseCode(bookingTransaction);

      await OnArrivalOutboundWebhookQueue.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: OnArrivalPaymentStatusEnum.PAYMENT_FAILED,
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          paymentMode,
          userId: bookingTransaction.customer.code,
          currency: 'INR',
          createdAt: bookingTransaction.createdAt.toISO() || '',
          gatewayResponseCode,
          utr: bookingTransaction.getResolvedUtr(),
          failureReason: 'Payment timeout - transaction cancelled',
          metadata: {
            transactionStatus: bookingTransaction.transactionStatus,
            bookingStatus: bookingTransaction.bookingStatus,
            timeoutReason: 'Payment timeout - transaction cancelled',
            onArrivalOrderId: bookingTransaction.onArrivalOrderId,
            onArrivalTransactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
          },
        },
        bookingTransaction.customerId,
      );
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_TIMEOUT,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handleBookingConfirmation(
    bookingTransactionId: number,
    onArrivalBookingReference: string,
  ): Promise<void> {
    const startTime = process.hrtime.bigint();
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .useTransaction(trx)
        .forUpdate()
        .first();
      if (!bookingTransaction) {
        throw new NotFoundException('Booking transaction not found');
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;

      if (bookingTransaction.transactionStatus !== BookingTransactionStatusEnum.PAYMENT_SUCCESS) {
        throw new UnProcessableException('Payment must be successful before booking confirmation');
      }

      if (bookingTransaction.bookingStatus !== BookingStatusEnum.PAYMENT_SUCCESS) {
        throw new UnProcessableException('Booking must be in PAYMENT_SUCCESS state to confirm');
      }

      const meta = bookingTransaction.getMeta();
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.SUCCESS;
      bookingTransaction.bookingStatus = BookingStatusEnum.CONFIRMED;
      bookingTransaction.bookingReference = onArrivalBookingReference;

      bookingTransaction.meta = {
        ...meta,
        onArrivalBookingReference,
        bookingConfirmedAt: new Date().toISOString(),
      } as BookingTransactionMetaType;

      await bookingTransaction.useTransaction(trx).save();

      // Record timeline event for booking confirmation
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.BOOKING_CONFIRMED,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.WEBHOOK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          previousStatus,
          previousBookingStatus,
          eventData: {
            bookingReference: onArrivalBookingReference,
          },
          rewardsTransactionId: bookingTransaction.rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      // Coin-ledger completion (HOLD->SPENT if not already, mark COMPLETED,
      // fire the bank burn-sync event) has migrated to reward-service. The
      // booking's own CONFIRMED status is already durably committed above —
      // a failure here is caught, logged, and left for the reconciliation
      // sweep to retry; safe to repeat since reward-service's
      // completeRewardPurchaseTransaction() is idempotent (a no-op once
      // already COMPLETED).
      if (rewardsTransactionId) {
        try {
          await RewardServiceBurnClient.complete(rewardsTransactionId);
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.ON_ARRIVAL_BOOKING_CONFIRMED,
            status: 'error',
            payload: { bookingTransactionId, rewardsTransactionId },
            error: { message: `completeBookingTransaction failed, will be retried by reconciliation sweep: ${error instanceof Error ? error.message : String(error)}` },
          });
        }
      }

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CONFIRMED,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, onArrivalBookingReference },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          bookingReference: onArrivalBookingReference,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CONFIRMED,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, onArrivalBookingReference },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handleBookingCancellation(bookingTransactionId: number, cancellationReason?: string): Promise<void> {
    const startTime = process.hrtime.bigint();
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .useTransaction(trx)
        .forUpdate()
        .first();
      if (!bookingTransaction) {
        throw new NotFoundException('Booking transaction not found');
      }

      if (bookingTransaction.bookingStatus !== BookingStatusEnum.CONFIRMED) {
        throw new UnProcessableException('Can only cancel CONFIRMED bookings');
      }

      const meta = bookingTransaction.getMeta();
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.bookingStatus = BookingStatusEnum.CANCELLED;
      bookingTransaction.meta = {
        ...meta,
        bookingCancelledAt: new Date().toISOString(),
        cancellationReason,
      } as BookingTransactionMetaType;

      await bookingTransaction.useTransaction(trx).save();

      // Record timeline event for booking cancellation
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.BOOKING_CANCELLED,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.WEBHOOK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          previousBookingStatus,
          eventData: {
            cancellationReason,
          },
          processedBy: 'SYSTEM',
        },
        trx,
      });

      // Mark coin back as ineligible due to cancellation
      await CoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'CANCELLED', trx);

      await trx.commit();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CANCELLED,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, cancellationReason },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          bookingStatus: bookingTransaction.bookingStatus,
          cancellationReason,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CANCELLED,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, cancellationReason },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async getStatus(bookingTransactionId: number): Promise<{
    transactionStatus: BookingTransactionStatusEnum;
    bookingStatus: BookingStatusEnum;
    paymentStatus?: PaymentTransactionStatusEnum;
    coinsRedeemed: number;
    finalAmount: number;
  }> {
    const bookingTransaction = await BookingTransaction.query()
      .where('id', bookingTransactionId)
      .preload('paymentTransaction')
      .first();

    if (!bookingTransaction) {
      throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
    }

    return {
      transactionStatus: bookingTransaction.transactionStatus,
      bookingStatus: bookingTransaction.bookingStatus,
      paymentStatus: bookingTransaction.paymentTransaction?.transactionStatus,
      coinsRedeemed: bookingTransaction.coinsRedeemed,
      finalAmount: bookingTransaction.finalAmount,
    };
  }

  private async getRewardsTransactionStatus(
    rewardsTransactionId: number,
  ): Promise<RewardsTransactionStatusEnum | undefined> {
    try {
      return await RewardServiceBurnClient.getStatus(rewardsTransactionId);
    } catch {
      // Informational-only field on a timeline event — never block/throw
      // the caller over it.
      return undefined;
    }
  }
}

export default new PaymentCallbackService();
