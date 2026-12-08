import Database from '@ioc:Adonis/Lucid/Database';
import BookingTransaction, { BookingTransactionStatusEnum, BookingTransactionMetaType } from 'App/Models/BookingTransaction';
import RewardsSubTransaction, {
  RewardsSubTransactionTypeEnum,
  RewardsSubTransactionPurposeEnum,
  RewardsSubTransactionStatusEnum,
} from 'App/Models/RewardsSubTransaction';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentRefundRequestLog, { PaymentRefundStatusEnum } from 'App/Models/PaymentRefundRequestLog';
import CoinsManagementService from './CoinsManagementService';
import RewardServiceBurnClient from '../RewardServiceBurnClient';
import OnArrivalOutboundWebhookQueue from 'App/Queues/OnArrivalOutboundWebhookQueue';
import RewardsService from 'App/Services/RewardsService';
import MonitoringService from 'App/Services/MonitoringService';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import NotFoundException from 'App/Exceptions/NotFoundException';
import { DateTime } from 'luxon';
import { COINS_CONVERSION_RATE_PER_INR } from 'Contracts/constants/OnArrival';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';
import {
  RefundTypeEnum,
  RefundResultStatusEnum,
  PaymentGatewayEnum,
  BookingTimelineEventTypeEnum,
  BookingTimelineEventSourceEnum,
} from 'Contracts/enums/OnArrival';
import BookingTimelineService from './BookingTimelineService';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import AirpayApiService from 'App/Libraries/Airpay';
import PayuApiService from 'App/Libraries/Payu';
import PaymentCallbackService from './PaymentCallbackService';
import { BookingPaymentCallbackEventTypeEnum } from 'App/Kafka/Producers/RewardServiceBookingPaymentCallbackProducer';
import KafkaOutboxService from 'App/Services/KafkaOutboxService';

const COINS_TO_CURRENCY_RATIO = 1 / COINS_CONVERSION_RATE_PER_INR;

class BookingRefundService {
  // Mirrors CoinsManagementService.refundSpentCoins's own status check - a RewardsTransaction outside
  // these statuses (e.g. FAILED, from a HOLD-coins release) has no spent coins left to refund.
  private isCoinRefundable(status: RewardsTransactionStatusEnum): boolean {
    return [
      RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
      RewardsTransactionStatusEnum.COMPLETED,
      RewardsTransactionStatusEnum.REFUND_INITIATED,
      RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
    ].includes(status);
  }

  private calculateAmountRefunded(refundDetails: NonNullable<BookingTransactionMetaType['refundDetails']>): number {
    return refundDetails.reduce((sum, refund) => sum + (refund.cashRefund ?? 0), 0);
  }

  /**
   * Once a booking is authoritatively fully refunded (payment gateway confirmed, BookingTransaction
   * marked REFUNDED), the linked RewardsTransaction must not be left at PARTIALLY_REFUNDED/FAILED/etc -
   * that can happen because its own status is set by a separate, amount-based calculation (in
   * CoinsManagementService.refundSpentCoins) or skipped entirely when coins were already released via
   * a HOLD release. This aligns it to the terminal status once the booking side is known to be done.
   */
  // Migrated to novio-reward-service (RewardServiceBurnClient.forceFullyRefunded()).
  private async alignRewardsTransactionToFullyRefunded(rewardsTransactionId: number): Promise<void> {
    await RewardServiceBurnClient.forceFullyRefunded(rewardsTransactionId);
  }

  /**
   * Refunds a flight booking payment transaction that must not be treated as successful anymore -
   * e.g. a delayed/duplicate gateway webhook reported Success after the booking had already been
   * marked FAILED and its held coins released. Not for OnArrival-initiated cancellations - those
   * now go through novio-reward-service's BookingRefundService.initiateRefund directly.
   */
  public async initiateFlightBookingTransactionRefund(data: {
    customerId: number;
    transactionId: number;
    refundReason?: string;
  }): Promise<void> {
    const paymentTransaction = await PaymentTransaction.findOneBy({ id: data.transactionId });
    if (!paymentTransaction) {
      throw new UnProcessableException('Transaction not found');
    }

    if (paymentTransaction.productType !== AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
      throw new UnProcessableException('Transaction is not a flight booking transaction');
    }

    if (
      paymentTransaction.isRefunded ||
      paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.REFUND_INITIATED
    ) {
      return;
    }

    if (paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU) {
      await PayuApiService.initiateTransactionRefund(paymentTransaction);
    } else {
      await AirpayApiService.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);
    }

    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      refundInitiationDate: DateTime.now(),
      ...(data.refundReason ? { remark: data.refundReason } : {}),
    });

    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        meta: paymentTransactionMeta,
        transactionStatus: PaymentTransactionStatusEnum.REFUND_INITIATED,
      },
    );

    // Routes to a genuinely local (pre-migration) BookingTransaction row if
    // one somehow still exists, otherwise a durable Kafka event for
    // reward-service's own consumer — replaces a local-only query that
    // silently found nothing for any booking created after that table moved
    // to reward-service (the same gap already closed for
    // PAYMENT_SUCCESS/FAILURE/TIMEOUT).
    try {
      await PaymentCallbackService.dispatchFlightBookingCallback(
        paymentTransaction,
        BookingPaymentCallbackEventTypeEnum.PAYMENT_REFUND_INITIATED,
        data.refundReason,
      );
    } catch (error) {
      console.error(`Failed to dispatch refund-initiated callback for PaymentTransaction ${paymentTransaction.id}:`, error);
    }
  }

  public async handleFlightBookingRefundWebhook(
    transactionId: number,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    webhookResponse: any,
  ): Promise<void> {
    const paymentTransaction = await PaymentTransaction.find(transactionId);
    if (!paymentTransaction) {
      throw new NotFoundException('Payment transaction not found');
    }

    // FIFO matching: Match webhook to oldest pending refund request with same amount
    // Payment gateways process refunds in FIFO order, so we match the same way
    // Note: refundAirpayId is stored for audit purposes but not used in matching
    // as gateways don't always include it in webhook responses
    const pendingLog = await PaymentRefundRequestLog.query()
      .where(PaymentRefundRequestLog.queryColumn('transactionId'), paymentTransaction.id)
      .andWhereNot(PaymentRefundRequestLog.queryColumn('status'), PaymentRefundStatusEnum.SUCCESS)
      .orderBy(PaymentRefundRequestLog.queryColumn('apiCalledAt'), 'asc') // FIFO: oldest first
      .first();

    if (pendingLog) {
      // Queue-based partial refund - use FIFO matching
      await this.handleQueueBasedRefundWebhook(pendingLog, webhookResponse);
    } else {
      // Automatic refund (not customer-initiated)
      if (paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU) {
        await this.handlePayuAutoRefundSuccess(transactionId, webhookResponse);
      } else {
        await this.handleAirpayRefundSuccess(transactionId);
      }
    }
  }

  private async handleQueueBasedRefundWebhook(
    pendingLog: PaymentRefundRequestLog,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    webhookResponse: any,
  ): Promise<void> {
    // Update refund request log with webhook confirmation — Payment domain,
    // genuinely still customer-api-owned regardless of where the booking lives.
    await PaymentRefundRequestLog.updateOneBy(
      { id: pendingLog.id },
      {
        status: PaymentRefundStatusEnum.SUCCESS,
        webhookReceivedAt: DateTime.local(),
        error: false,
        meta: {
          ...pendingLog.meta,
          paymentGatewayWebhookResponse: webhookResponse,
        },
      },
    );

    // BookingTransaction now lives in reward-service — route there via Kafka
    // (same dispatch shape as PaymentCallbackService.dispatchFlightBookingCallback)
    // instead of a local query that silently finds nothing for any
    // post-migration booking. The local branch below only matters for a
    // genuinely pre-migration row, which should no longer exist in practice.
    const bookingTransaction = await BookingTransaction.find(pendingLog.bookingTransactionId);
    if (bookingTransaction) {
      return this.handleQueueBasedRefundWebhookLocal(pendingLog);
    }

    const outboxEvent = await KafkaOutboxService.enqueueBookingPaymentCallback({
      bookingTransactionId: pendingLog.bookingTransactionId,
      eventType: BookingPaymentCallbackEventTypeEnum.REFUND_COMPLETED,
      refundReference: pendingLog.refundReference,
    });
    await KafkaOutboxService.tryPublish(outboxEvent);
  }

  // Pre-migration fallback only — faithful copy of the original local logic,
  // kept callable (not commented out) since it's still correct for a
  // genuinely local row, just no longer the live path.
  private async handleQueueBasedRefundWebhookLocal(pendingLog: PaymentRefundRequestLog): Promise<void> {
    await this.markRefundAsCompleted(pendingLog.bookingTransactionId, pendingLog.refundReference);

    // // Fetch updated BookingTransaction and refund detail
    const bookingTransaction = await BookingTransaction.find(pendingLog.bookingTransactionId);
    if (!bookingTransaction) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
        status: 'error',
        payload: { bookingTransactionId: pendingLog.bookingTransactionId, refundReference: pendingLog.refundReference },
        error: { message: 'Booking transaction not found after marking refund as completed' },
      });
      return;
    }
    const refundDetails = bookingTransaction.getRefundDetails();
    const refund = refundDetails.find((r) => r.refundReference === pendingLog.refundReference);
    if (!refund) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
        status: 'error',
        payload: { bookingTransactionId: pendingLog.bookingTransactionId, refundReference: pendingLog.refundReference },
        error: { message: 'Refund detail not found after marking refund as completed' },
      });
      return;
    }

    // Release coins on refund success. The "already settled" guard (coins
    // already released via a prior FAILED/HOLD-release) now lives entirely
    // on reward-service's side — it silently skips rather than erroring,
    // same semantics as the local isCoinRefundable() check this replaced.
    if (bookingTransaction.rewardsTransactionId) {
      const refundDetails = bookingTransaction.getRefundDetails();
      const totalAlreadyRefunded = refundDetails
        .filter((r) => r.refundReference !== pendingLog.refundReference)
        .reduce((sum, r) => sum + (r.refundAmount ?? 0), 0);

      await CoinsManagementService.refundSpentCoins(bookingTransaction.rewardsTransactionId, refund.coinsReleased ?? 0, {
        totalRefundAmount: refund.refundAmount ?? 0,
        totalAlreadyRefunded,
        originalAmount: bookingTransaction.baseAmount,
        refundReference: pendingLog.refundReference,
      });

      if ((refund.coinsReleased ?? 0) > 0) {
        bookingTransaction.coinsRefunded = (bookingTransaction.coinsRefunded || 0) + (refund.coinsReleased ?? 0);
        await bookingTransaction.save();
      }
    }

    // // Apply coinsEarnedReduction on refund success (enable if earned coins reduction is required)
    // await this.applyCoinsEarnedReduction(bookingTransaction, refund);

    // Update BookingTransaction status to REFUNDED if all cash refunds are confirmed
    const allRefundsComplete = refundDetails.every(
      (r) => (!r.paymentRefundRequestLogId && !r.triggeredBy) || r.refundStatus === PaymentRefundStatusEnum.SUCCESS,
    );
    if (allRefundsComplete && bookingTransaction.transactionStatus !== BookingTransactionStatusEnum.REFUNDED) {
      await BookingTransaction.updateOneBy(
        { id: bookingTransaction.id },
        { transactionStatus: BookingTransactionStatusEnum.REFUNDED },
      );
    }

    if (allRefundsComplete && bookingTransaction.rewardsTransactionId) {
      await this.alignRewardsTransactionToFullyRefunded(bookingTransaction.rewardsTransactionId);
    }

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_AIRPAY_REFUND_CALLBACK_SUCCESS,
      status: 'success',
      payload: {
        bookingTransactionId: pendingLog.bookingTransactionId,
        refundReference: pendingLog.refundReference,
      },
      response: {
        customerId: bookingTransaction.customerId,
        coinsReleased: refund.coinsReleased,
        refundAmount: refund.refundAmount,
        refundType: refund.refundType,
        allRefundsComplete,
        transactionStatus: bookingTransaction.transactionStatus,
      },
    });

    try {
      await OnArrivalOutboundWebhookQueue.sendRefundWebhook(
        {
          refundId: refund.refundReference || '',
          paymentId: bookingTransaction.id.toString(),
          status: RefundResultStatusEnum.REFUND_SUCCESSFUL,
          refundAmount: refund.refundAmount ?? 0,
          cashRefunded: refund.cashRefund ?? 0,
          coinsRefunded: refund.coinsReleased ?? 0,
          coinsRefundedValue: (refund.coinsReleased ?? 0) / COINS_TO_CURRENCY_RATIO,
          refundGateway: pendingLog.paymentGateway || PaymentGatewayEnum.AIRPAY,
          isPartialRefund: refund.refundType === RefundTypeEnum.PARTIAL,
          createdAt: refund.refundDate || '',
          refundedAt: refund.refundDate,
          completedAt: refund.refundDate,
          metadata: {
            refundReference: refund.refundReference,
            refundSubTransactionId: refund.subTransactionId,
            refundReason: refund.refundReason,
            internalRefundLogId: refund.internalRefundLogId,
            paymentRefundRequestLogId: refund.paymentRefundRequestLogId,
            refundStatus: refund.refundStatus,
            originalAmount: bookingTransaction.baseAmount,
          },
          refundSubTransactionId: refund.subTransactionId,
        },
        bookingTransaction.customerId,
      );
    } catch (webhookError) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
        status: 'error',
        payload: { bookingTransactionId: pendingLog.bookingTransactionId, refundReference: pendingLog.refundReference },
        error: { message: webhookError instanceof Error ? webhookError.message : String(webhookError) },
      });
    }
  }

  public async handleAirpayRefundSuccess(transactionId: number): Promise<void> {
    const paymentTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('id'), transactionId)
      .first();
    if (!paymentTransaction) {
      throw new NotFoundException('Payment transaction not found');
    }

    const airpayId =
      paymentTransaction.meta?.transactionCallbackResponse?.APTRANSACTIONID?.toString() ??
      paymentTransaction.meta?.transactionStatusUpdateResponse?.APTRANSACTIONID?.toString();

    if (!airpayId) {
      throw new UnProcessableException('Airpay transaction ID not found in callback response');
    }

    const internalRefundLogId = `AIRPAY_AUTO_REFUND_${airpayId}`;

    // BookingTransaction now lives in reward-service — route there via Kafka
    // instead of a local query that silently finds nothing for any
    // post-migration booking. The local branch below only matters for a
    // genuinely pre-migration row, which should no longer exist in practice.
    const bookingTransaction = await BookingTransaction.query()
      .where(BookingTransaction.queryColumn('transactionId'), paymentTransaction.id)
      .first();
    if (bookingTransaction) {
      return this.handleAirpayRefundSuccessLocal(transactionId, internalRefundLogId);
    }

    if (!paymentTransaction.bookingTransactionId) {
      console.error(
        `[handleAirpayRefundSuccess] No local or remote booking reference for PaymentTransaction ${paymentTransaction.id}`,
      );
      return;
    }

    const outboxEvent = await KafkaOutboxService.enqueueBookingPaymentCallback({
      bookingTransactionId: paymentTransaction.bookingTransactionId,
      eventType: BookingPaymentCallbackEventTypeEnum.AUTO_REFUND_SUCCESS,
      triggeredBy: 'AIRPAY',
      internalRefundLogId,
      refundReason: 'Automatic refund triggered by payment gateway',
    });
    await KafkaOutboxService.tryPublish(outboxEvent);
  }

  // Pre-migration fallback only — faithful copy of the original local logic.
  private async handleAirpayRefundSuccessLocal(transactionId: number, internalRefundLogId: string): Promise<void> {
    const trx = await Database.transaction();

    try {
      const paymentTransaction = await PaymentTransaction.query()
        .where(PaymentTransaction.queryColumn('id'), transactionId)
        .useTransaction(trx)
        .first();
      if (!paymentTransaction) {
        throw new NotFoundException('Payment transaction not found');
      }

      const bookingTransaction = await BookingTransaction.query()
        .where(BookingTransaction.queryColumn('transactionId'), paymentTransaction.id)
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for payment transaction ID: ${transactionId}`);
      }

      const meta = bookingTransaction.getMeta();
      const refundDetails = bookingTransaction.getRefundDetails();

      // Idempotency: Check if this specific Airpay refund has already been processed
      const alreadyProcessed = refundDetails.some((refund) => refund.internalRefundLogId === internalRefundLogId);

      if (alreadyProcessed) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      if (!rewardsTransactionId) {
        throw new UnProcessableException('Rewards transaction ID not found');
      }

      // If the HOLD coins were already released back to balance (e.g. the booking had already
      // been marked FAILED before this gateway refund arrived), they must not be credited again
      // here via refundSpentCoins - only the cash side is still owed. Now a remote read (the
      // local RewardsTransaction row this used to check no longer exists) since this directly
      // affects the CASH refund math below, not just whether to call refundSpentCoins.
      const remoteStatus = await RewardServiceBurnClient.getStatus(rewardsTransactionId);
      const coinsAlreadySettled = !this.isCoinRefundable(remoteStatus);

      // Calculate refund amounts
      const originalCash = bookingTransaction.finalAmount;
      const originalCoins = coinsAlreadySettled ? 0 : bookingTransaction.coinsRedeemed;

      const totalCashRefunded = this.calculateAmountRefunded(refundDetails);
      const totalCoinsRefunded = refundDetails.reduce((sum, refund) => sum + (refund.coinsReleased ?? 0), 0);

      const cashToRefund = originalCash - totalCashRefunded;
      const coinsToRefund = originalCoins - totalCoinsRefunded;

      if (cashToRefund <= 0 && coinsToRefund <= 0) {
        await trx.rollback();
        return;
      }

      // Calculate coin refund value using conversion ratio: 5 coins = 1 rupee
      const coinsToRefundValue = coinsToRefund / COINS_TO_CURRENCY_RATIO;
      const totalRefundAmount = cashToRefund + coinsToRefundValue;

      // Calculate already refunded amounts for status determination
      const totalCoinsRefundedValue = totalCoinsRefunded / COINS_TO_CURRENCY_RATIO;
      const totalAlreadyRefunded = totalCashRefunded + totalCoinsRefundedValue;

      // Get customer's current coin balance before refund
      const customerBalance = await RewardsService.getCustomerRewardsBalance(bookingTransaction.customerId);
      const balanceBefore = customerBalance.coins + customerBalance.promoCoins;
      const balanceAfter = balanceBefore + coinsToRefund;

      // Generate refund reference for Airpay-triggered refund
      const airpayRefundReference = `AIRPAY_AUTO_${paymentTransaction.id}_${DateTime.now().toMillis()}`;

      // Create Refund Sub-Transaction
      const refundSubTransaction = await RewardsSubTransaction.create(
        {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          rewardsTransactionId,
          type: RewardsSubTransactionTypeEnum.CREDIT,
          purpose: RewardsSubTransactionPurposeEnum.REFUND,
          status: RewardsSubTransactionStatusEnum.COMPLETED,
          coins: coinsToRefund, // Coin count
          balanceBefore,
          balanceAfter,
          refundId: airpayRefundReference,
          meta: {
            bookingTransactionId: bookingTransaction.id,
            refundAmount: totalRefundAmount, // Cash + coin VALUE
            refundDate: DateTime.now().toISO() || '',
          },
        },
        { client: trx },
      );

      refundDetails.push({
        refundType: RefundTypeEnum.FULL,
        refundAmount: totalRefundAmount, // Cash + coin VALUE
        refundPercentage: 100,
        refundDate: DateTime.now().toISO(),
        coinsReleased: coinsToRefund, // Coin count
        coinsBurned: 0,
        cashRefund: cashToRefund,
        refundReference: airpayRefundReference,
        subTransactionId: refundSubTransaction.id,
        internalRefundLogId,
        refundReason: 'Automatic refund triggered by payment gateway',
        triggeredBy: 'AIRPAY',
        refundStatus: PaymentRefundStatusEnum.SUCCESS,
        refundCompletedAt: DateTime.now().toISO(),
      });

      bookingTransaction.meta = {
        ...meta,
        refundDetails,
      } as BookingTransactionMetaType;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.REFUNDED;
      bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);

      // Update coinsRefunded column for easy querying
      if (coinsToRefund > 0) {
        bookingTransaction.coinsRefunded = (bookingTransaction.coinsRefunded || 0) + coinsToRefund;
      }

      await bookingTransaction.useTransaction(trx).save();

      await trx.commit();

      // Release coins if any — now after local commit (booking's own
      // REFUNDED status is already durable); pass totalRefundAmount context
      // so status can be set correctly based on cash + coins, and
      // refundReference so a retry of this exact request is a safe no-op.
      await CoinsManagementService.refundSpentCoins(rewardsTransactionId, coinsToRefund, {
        totalRefundAmount,
        totalAlreadyRefunded,
        originalAmount: bookingTransaction.baseAmount,
        refundReference: airpayRefundReference,
      });

      await this.alignRewardsTransactionToFullyRefunded(rewardsTransactionId);

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_AIRPAY_REFUND_CALLBACK_SUCCESS,
        status: 'success',
        payload: { transactionId },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          cashToRefund,
          coinsToRefund,
          totalRefundAmount,
          transactionStatus: bookingTransaction.transactionStatus,
          triggeredBy: 'AIRPAY',
        },
      });

      const refundDetail = refundDetails[refundDetails.length - 1];
      if (!refundDetail.paymentRefundRequestLogId) {
        await OnArrivalOutboundWebhookQueue.sendRefundWebhook(
          {
            refundId: refundDetail.refundReference || '',
            paymentId: bookingTransaction.id.toString(),
            status: RefundResultStatusEnum.REFUND_SUCCESSFUL,
            refundAmount: totalRefundAmount, // Cash + coin VALUE
            cashRefunded: cashToRefund,
            coinsRefunded: coinsToRefund, // Coin count
            coinsRefundedValue: coinsToRefundValue, // Coin monetary value
            refundGateway: PaymentGatewayEnum.AIRPAY,
            isPartialRefund: false,
            createdAt: refundDetail.refundDate || '',
            refundedAt: refundDetail.refundDate,
            completedAt: refundDetail.refundDate,
            metadata: {
              refundReference: refundDetail.refundReference,
              refundSubTransactionId: refundSubTransaction.id,
              refundReason: 'Automatic refund triggered by payment gateway',
              internalRefundLogId,
              triggeredBy: 'AIRPAY',
              originalAmount: bookingTransaction.finalAmount,
            },
            refundSubTransactionId: refundSubTransaction.id,
          },
          bookingTransaction.customerId,
        );
      }
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_AIRPAY_REFUND_CALLBACK_SUCCESS,
        status: 'error',
        payload: { transactionId },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  /**
   * Handles PayU automatic refund (not customer-initiated).
   * Uses mihpayid for idempotency and follows same pattern as handleAirpayRefundSuccess.
   */
  public async handlePayuAutoRefundSuccess(
    transactionId: number,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    webhookResponse: any,
  ): Promise<void> {
    const paymentTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('id'), transactionId)
      .first();
    if (!paymentTransaction) {
      throw new NotFoundException('Payment transaction not found');
    }

    const mihpayid =
      paymentTransaction?.meta?.payuVerifyPaymentResponse?.transactionDetails?.[paymentTransaction.orderId]
        ?.mihpayid ||
      (paymentTransaction.meta?.payuCallbackResponse as { mihpayid?: string })?.mihpayid ||
      webhookResponse?.mihpayid;

    if (!mihpayid) {
      throw new UnProcessableException('PayU transaction ID (mihpayid) not found');
    }

    const internalRefundLogId = `PAYU_AUTO_REFUND_${mihpayid}`;

    // BookingTransaction now lives in reward-service — route there via Kafka
    // instead of a local query that silently finds nothing for any
    // post-migration booking. The local branch below only matters for a
    // genuinely pre-migration row, which should no longer exist in practice.
    const bookingTransaction = await BookingTransaction.query()
      .where(BookingTransaction.queryColumn('transactionId'), paymentTransaction.id)
      .first();
    if (bookingTransaction) {
      return this.handlePayuAutoRefundSuccessLocal(transactionId, internalRefundLogId);
    }

    if (!paymentTransaction.bookingTransactionId) {
      console.error(
        `[handlePayuAutoRefundSuccess] No local or remote booking reference for PaymentTransaction ${paymentTransaction.id}`,
      );
      return;
    }

    const outboxEvent = await KafkaOutboxService.enqueueBookingPaymentCallback({
      bookingTransactionId: paymentTransaction.bookingTransactionId,
      eventType: BookingPaymentCallbackEventTypeEnum.AUTO_REFUND_SUCCESS,
      triggeredBy: 'PAYU',
      internalRefundLogId,
      refundReason: 'Automatic refund triggered by payment gateway',
    });
    await KafkaOutboxService.tryPublish(outboxEvent);
  }

  // Pre-migration fallback only — faithful copy of the original local logic.
  private async handlePayuAutoRefundSuccessLocal(
    transactionId: number,
    internalRefundLogId: string,
  ): Promise<void> {
    const trx = await Database.transaction();

    try {
      const paymentTransaction = await PaymentTransaction.query()
        .where(PaymentTransaction.queryColumn('id'), transactionId)
        .useTransaction(trx)
        .first();
      if (!paymentTransaction) {
        throw new NotFoundException('Payment transaction not found');
      }

      const bookingTransaction = await BookingTransaction.query()
        .where(BookingTransaction.queryColumn('transactionId'), paymentTransaction.id)
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for payment transaction ID: ${transactionId}`);
      }

      const meta = bookingTransaction.getMeta();
      const refundDetails = bookingTransaction.getRefundDetails();

      // Idempotency: Check if this specific PayU refund has already been processed
      const alreadyProcessed = refundDetails.some((refund) => refund.internalRefundLogId === internalRefundLogId);

      if (alreadyProcessed) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      if (!rewardsTransactionId) {
        throw new UnProcessableException('Rewards transaction ID not found');
      }

      // If the HOLD coins were already released back to balance (e.g. the booking had already
      // been marked FAILED before this gateway refund arrived), they must not be credited again
      // here via refundSpentCoins - only the cash side is still owed. Now a remote read (the
      // local RewardsTransaction row this used to check no longer exists) since this directly
      // affects the CASH refund math below, not just whether to call refundSpentCoins.
      const remoteStatus = await RewardServiceBurnClient.getStatus(rewardsTransactionId);
      const coinsAlreadySettled = !this.isCoinRefundable(remoteStatus);

      // Calculate refund amounts
      const originalCash = bookingTransaction.finalAmount;
      const originalCoins = coinsAlreadySettled ? 0 : bookingTransaction.coinsRedeemed;

      const totalCashRefunded = this.calculateAmountRefunded(refundDetails);
      const totalCoinsRefunded = refundDetails.reduce((sum, refund) => sum + (refund.coinsReleased ?? 0), 0);

      const cashToRefund = originalCash - totalCashRefunded;
      const coinsToRefund = originalCoins - totalCoinsRefunded;

      if (cashToRefund <= 0 && coinsToRefund <= 0) {
        await trx.rollback();
        return;
      }

      // Calculate coin refund value using conversion ratio: 5 coins = 1 rupee
      const coinsToRefundValue = coinsToRefund / COINS_TO_CURRENCY_RATIO;
      const totalRefundAmount = cashToRefund + coinsToRefundValue;

      const totalCoinsRefundedValue = totalCoinsRefunded / COINS_TO_CURRENCY_RATIO;
      const totalAlreadyRefunded = totalCashRefunded + totalCoinsRefundedValue;

      const customerBalance = await RewardsService.getCustomerRewardsBalance(bookingTransaction.customerId);
      const balanceBefore = customerBalance.coins + customerBalance.promoCoins;
      const balanceAfter = balanceBefore + coinsToRefund;

      const payuRefundReference = `PAYU_AUTO_${paymentTransaction.id}_${DateTime.now().toMillis()}`;

      const refundSubTransaction = await RewardsSubTransaction.create(
        {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          rewardsTransactionId,
          type: RewardsSubTransactionTypeEnum.CREDIT,
          purpose: RewardsSubTransactionPurposeEnum.REFUND,
          status: RewardsSubTransactionStatusEnum.COMPLETED,
          coins: coinsToRefund,
          balanceBefore,
          balanceAfter,
          refundId: payuRefundReference,
          meta: {
            bookingTransactionId: bookingTransaction.id,
            refundAmount: totalRefundAmount,
            refundDate: DateTime.now().toISO() || '',
          },
        },
        { client: trx },
      );

      refundDetails.push({
        refundType: RefundTypeEnum.FULL,
        refundAmount: totalRefundAmount,
        refundPercentage: 100,
        refundDate: DateTime.now().toISO(),
        coinsReleased: coinsToRefund,
        coinsBurned: 0,
        cashRefund: cashToRefund,
        refundReference: payuRefundReference,
        subTransactionId: refundSubTransaction.id,
        internalRefundLogId,
        refundReason: 'Automatic refund triggered by payment gateway',
        triggeredBy: 'PAYU',
        refundStatus: PaymentRefundStatusEnum.SUCCESS,
        refundCompletedAt: DateTime.now().toISO(),
      });

      bookingTransaction.meta = {
        ...meta,
        refundDetails,
      } as BookingTransactionMetaType;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.REFUNDED;
      bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);

      if (coinsToRefund > 0) {
        bookingTransaction.coinsRefunded = (bookingTransaction.coinsRefunded || 0) + coinsToRefund;
      }

      await bookingTransaction.useTransaction(trx).save();

      await trx.commit();

      // Release coins if any — now after local commit (booking's own
      // REFUNDED status is already durable); refundReference makes a retry
      // of this exact request a safe no-op.
      await CoinsManagementService.refundSpentCoins(rewardsTransactionId, coinsToRefund, {
        totalRefundAmount,
        totalAlreadyRefunded,
        originalAmount: bookingTransaction.baseAmount,
        refundReference: payuRefundReference,
      });

      await this.alignRewardsTransactionToFullyRefunded(rewardsTransactionId);

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
        status: 'success',
        payload: { transactionId },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          cashToRefund,
          coinsToRefund,
          totalRefundAmount,
          transactionStatus: bookingTransaction.transactionStatus,
          triggeredBy: 'PAYU',
        },
      });

      const refundDetail = refundDetails[refundDetails.length - 1];
      if (!refundDetail.paymentRefundRequestLogId) {
        await OnArrivalOutboundWebhookQueue.sendRefundWebhook(
          {
            refundId: refundDetail.refundReference || '',
            paymentId: bookingTransaction.id.toString(),
            status: RefundResultStatusEnum.REFUND_SUCCESSFUL,
            refundAmount: totalRefundAmount,
            cashRefunded: cashToRefund,
            coinsRefunded: coinsToRefund,
            coinsRefundedValue: coinsToRefundValue,
            refundGateway: PaymentGatewayEnum.PAYU,
            isPartialRefund: false,
            createdAt: refundDetail.refundDate || '',
            refundedAt: refundDetail.refundDate,
            completedAt: refundDetail.refundDate,
            metadata: {
              refundReference: refundDetail.refundReference,
              refundSubTransactionId: refundSubTransaction.id,
              refundReason: 'Automatic refund triggered by PayU',
              internalRefundLogId,
              triggeredBy: 'PAYU',
              originalAmount: bookingTransaction.finalAmount,
            },
            refundSubTransactionId: refundSubTransaction.id,
          },
          bookingTransaction.customerId,
        );
      }
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
        status: 'error',
        payload: { transactionId },
        error: { message: (error as Error).message },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async markRefundAsCompleted(bookingTransactionId: number, refundReference: string): Promise<void> {
    const trx = await Database.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      const refundDetails = bookingTransaction.getRefundDetails();
      const refundIndex = refundDetails.findIndex((r) => r.refundReference === refundReference);

      if (refundIndex === -1) {
        throw new UnProcessableException(`Refund with reference ${refundReference} not found`);
      }

      const refundDetail = refundDetails[refundIndex];

      // Write to the correct fields based on which keys the entry was created with
      if (refundDetail.paymentRefundRequestLogId) {
        refundDetails[refundIndex].refundStatus = PaymentRefundStatusEnum.SUCCESS;
        refundDetails[refundIndex].refundCompletedAt = DateTime.now().toISO();
      } else {
        refundDetails[refundIndex].airpayRefundStatus = PaymentRefundStatusEnum.SUCCESS;
        refundDetails[refundIndex].airpayRefundCompletedAt = DateTime.now().toISO();
      }

      const subTransactionId = refundDetails[refundIndex].subTransactionId;
      if (subTransactionId) {
        await RewardsSubTransaction.query()
          .where(RewardsSubTransaction.queryColumn('id'), subTransactionId)
          .useTransaction(trx)
          .update({ status: RewardsSubTransactionStatusEnum.COMPLETED });
      }

      bookingTransaction.meta = {
        ...bookingTransaction.getMeta(),
        refundDetails,
      } as BookingTransactionMetaType;

      bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);

      await bookingTransaction.useTransaction(trx).save();

      // Record REFUND_COMPLETED timeline event
      const refundCompletedEventType =
        refundDetail.refundType === RefundTypeEnum.PARTIAL
          ? BookingTimelineEventTypeEnum.PARTIAL_REFUND_COMPLETED
          : BookingTimelineEventTypeEnum.REFUND_COMPLETED;
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: refundCompletedEventType,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.REFUND,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          eventData: {
            refund: {
              refundReference,
              refundType: refundDetail.refundType,
              totalRefundAmount: refundDetail.refundAmount,
              cashRefund: refundDetail.cashRefund,
              coinsRefund: refundDetail.coinsReleased,
              completedAt: refundDetail.refundCompletedAt,
            },
          },
          transactionId: bookingTransaction.paymentTransaction?.id,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }
}

export default new BookingRefundService();
