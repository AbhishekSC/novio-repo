import db from '@adonisjs/lucid/services/db';
import BookingTransaction, { type BookingTransactionMetaType } from '#models/booking_transaction';
import {
  BookingTransactionStatusEnum,
  BookingStatusEnum,
  PaymentCancellationTypeEnum,
  BookingTimelineEventTypeEnum,
  BookingTimelineEventSourceEnum,
  PaymentGatewayEnum,
} from '#contracts/enums/on_arrival';
import BookingTimelineService from '#services/booking_timeline_service';
import BookingCoinsManagementService from '#services/booking_coins_management_service';
import BookingPaymentService from '#services/booking_payment_service';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import OnArrivalOutboundWebhookService from '#services/onarrival_outbound_webhook_service';
import NovioApiClient from '#services/novio_api_client';
import MonitoringService from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import UnProcessableException from '#exceptions/un_processable_exception';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import logger from '@adonisjs/core/services/logger';

// Faithful port of customer-api's app/Services/OnArrival/PaymentCallbackService.ts.
// Two structural simplifications vs. the original, both real improvements now that
// this logic and the coin ledger are the SAME service instead of two over HTTP/Kafka:
//  1. Hold->spent conversion (old: KafkaOutboxService.enqueueBurnCompletionTrigger,
//     needed because it crossed a service boundary) is now a direct local call —
//     no outbox/Kafka hop needed for a call that no longer leaves the process.
//  2. RewardServiceBurnClient.cancel/complete/getStatus (old: HTTP) are now direct
//     calls to RewardsBurnTransactionService.
class BookingPaymentCallbackService {
  // explicitRrn (carried over Kafka from the gateway webhook directly) takes
  // priority over the meta-derived fallback — see getPaymentGatewayRRN()'s
  // own comment for why that fallback exists at all (it's a safety net for
  // rows that predate this, not meant to be the primary path).
  private populatePaymentGatewayColumns(bookingTransaction: BookingTransaction, explicitRrn?: string): void {
    const rrn = explicitRrn || bookingTransaction.getPaymentGatewayRRN();
    if (rrn) {
      bookingTransaction.rrn = rrn;
    }
  }

  private getPaymentGateway(bookingTransaction: BookingTransaction): PaymentGatewayEnum {
    return (bookingTransaction.paymentTransaction?.paymentGateway as PaymentGatewayEnum) ?? PaymentGatewayEnum.AIRPAY;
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

  // Live lookup via bridge — restores the original's exact
  // bookingTransaction.customer.code behavior (same bridge getPaymentStatus uses).
  private async resolveUserId(customerId: number): Promise<string> {
    return (await NovioApiClient.getCustomerCode(customerId)) ?? '';
  }

  public async handlePaymentSuccess(bookingTransactionId: number, gatewayRrn?: string): Promise<void> {
    const trx = await db.transaction();
    const startTime = process.hrtime.bigint();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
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
        bookingTransaction.paymentTransaction.transactionStatus !== 'SUCCESS'
      ) {
        logger.warn(
          {
            bookingTransactionId,
            cacheStatus: bookingTransaction.paymentTransaction.transactionStatus,
          },
          'Payment cache not yet SUCCESS — proceeding with callback (cache may lag)',
        );
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction, gatewayRrn);
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.PAYMENT_SUCCESS;
      bookingTransaction.bookingStatus = BookingStatusEnum.PAYMENT_SUCCESS;
      bookingTransaction.meta = {
        ...meta,
        paymentSuccessAt: new Date().toISOString(),
      } as BookingTransactionMetaType;

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.PAYMENT_SUCCESS,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          previousStatus,
          previousBookingStatus,
          eventData: { transactionId: bookingTransaction.paymentTransaction?.orderId },
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      // No outbox/Kafka hop needed — same process now.
      if (rewardsTransactionId) {
        try {
          await RewardsBurnTransactionService.convertHoldToSpentTransaction(rewardsTransactionId);
        } catch (error) {
          logger.error(
            { err: error, bookingTransactionId },
            `[onarrival] convertHoldToSpentTransaction failed for booking ${bookingTransactionId}, will be retried by reconciliation`,
          );
        }
      }

      const paymentMode = bookingTransaction.getResolvedPaymentMode();
      const gatewayResponseCode = this.getGatewayResponseCode(bookingTransaction);
      const rrn = bookingTransaction.getPaymentGatewayRRN() || undefined;

      let earnedCampaigns = meta.earnedCampaigns ?? meta.appliedCampaigns;
      if (!earnedCampaigns || earnedCampaigns.length === 0) {
        earnedCampaigns = await BookingPaymentService.calculateEarnedCampaigns(
          bookingTransaction.customerId,
          bookingTransaction.id,
        );
      }

      await OnArrivalOutboundWebhookService.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: 'PAYMENT_SUCCESSFUL',
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          paymentMode,
          userId: await this.resolveUserId(bookingTransaction.customerId),
          currency: 'INR',
          payedAt: new Date().toISOString(),
          createdAt: bookingTransaction.createdAt.toISO() ?? '',
          gatewayResponseCode,
          utr: bookingTransaction.getResolvedUtr(),
          rrn,
          earnedCampaigns,
        },
        bookingTransaction.customerId,
      );

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_SUCCESS,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          orderId: bookingTransaction.onArrivalOrderId,
          coinsRedeemed: bookingTransaction.coinsRedeemed,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_SUCCESS,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handlePaymentFailure(bookingTransactionId: number, failureReason?: string, rrn?: string): Promise<void> {
    const trx = await db.transaction();
    const startTime = process.hrtime.bigint();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      if (
        [
          BookingTransactionStatusEnum.FAILED,
          BookingTransactionStatusEnum.PAYMENT_SUCCESS,
          BookingTransactionStatusEnum.SUCCESS,
        ].includes(bookingTransaction.transactionStatus)
      ) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction, rrn);
      const previousStatus = bookingTransaction.transactionStatus;
      const previousBookingStatus = bookingTransaction.bookingStatus;

      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.FAILED;
      bookingTransaction.bookingStatus = BookingStatusEnum.CANCELLED;
      bookingTransaction.meta = {
        ...meta,
        paymentFailedAt: new Date().toISOString(),
        failureReason,
      } as BookingTransactionMetaType;

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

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
          eventData: { failureReason },
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      if (rewardsTransactionId) {
        try {
          await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId);
        } catch (error) {
          logger.error(
            { err: error, bookingTransactionId },
            `[onarrival] releaseHoldCoins failed for booking ${bookingTransactionId}, will be retried by reconciliation`,
          );
        }
      }

      await BookingCoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'PAYMENT_FAILED');

      await OnArrivalOutboundWebhookService.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: 'PAYMENT_FAILED',
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          userId: await this.resolveUserId(bookingTransaction.customerId),
          currency: 'INR',
          createdAt: bookingTransaction.createdAt.toISO() ?? '',
          utr: bookingTransaction.getResolvedUtr(),
          failureReason,
        },
        bookingTransaction.customerId,
      );

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_FAILURE,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, failureReason },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_FAILURE,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, failureReason },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handlePaymentRefundInitiated(bookingTransactionId: number, refundReason?: string): Promise<void> {
    const trx = await db.transaction();
    const startTime = process.hrtime.bigint();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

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

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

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
          eventData: { refund: { refundReason } },
          transactionId: bookingTransaction.transactionId,
          rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      if (rewardsTransactionId && shouldReleaseHold) {
        try {
          await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId);
        } catch (error) {
          logger.error(
            { err: error, bookingTransactionId },
            `[onarrival] releaseHoldCoins failed for booking ${bookingTransactionId}, will be retried by reconciliation`,
          );
        }
      }

      await BookingCoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'FULL_REFUND');

      await OnArrivalOutboundWebhookService.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: 'REFUND_INITIATED',
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          userId: await this.resolveUserId(bookingTransaction.customerId),
          currency: 'INR',
          createdAt: bookingTransaction.createdAt.toISO() ?? '',
          utr: bookingTransaction.getResolvedUtr(),
          failureReason: refundReason,
        },
        bookingTransaction.customerId,
      );

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_REFUND_INITIATED,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, refundReason },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_REFUND_INITIATED,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, refundReason },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handlePaymentTimeout(bookingTransactionId: number, rrn?: string): Promise<void> {
    const trx = await db.transaction();
    const startTime = process.hrtime.bigint();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        await trx.rollback();
        throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
      }

      if (
        [
          BookingTransactionStatusEnum.CANCELLED,
          BookingTransactionStatusEnum.PAYMENT_SUCCESS,
          BookingTransactionStatusEnum.SUCCESS,
        ].includes(bookingTransaction.transactionStatus)
      ) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      const meta = bookingTransaction.getMeta();
      this.populatePaymentGatewayColumns(bookingTransaction, rrn);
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

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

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

      if (rewardsTransactionId) {
        try {
          await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId);
        } catch (error) {
          logger.error(
            { err: error, bookingTransactionId },
            `[onarrival] releaseHoldCoins failed for booking ${bookingTransactionId}, will be retried by reconciliation`,
          );
        }
      }

      await BookingCoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'PAYMENT_TIMEOUT');

      await OnArrivalOutboundWebhookService.sendPaymentWebhook(
        {
          paymentId: bookingTransaction.id.toString(),
          orderId: meta.onArrivalOrderId || bookingTransaction.onArrivalOrderId || '',
          amountInCash: bookingTransaction.finalAmount,
          amountInCoins: bookingTransaction.coinsRedeemedValue,
          totalAmount: bookingTransaction.baseAmount,
          coinRedeemed: bookingTransaction.coinsRedeemed,
          status: 'PAYMENT_FAILED',
          paymentGateway: this.getPaymentGateway(bookingTransaction),
          userId: await this.resolveUserId(bookingTransaction.customerId),
          currency: 'INR',
          createdAt: bookingTransaction.createdAt.toISO() ?? '',
          utr: bookingTransaction.getResolvedUtr(),
          failureReason: 'Payment timeout - transaction cancelled',
        },
        bookingTransaction.customerId,
      );

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_TIMEOUT,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_PAYMENT_CALLBACK_TIMEOUT,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handleBookingConfirmation(
    bookingTransactionId: number,
    onArrivalBookingReference: string,
  ): Promise<void> {
    const trx = await db.transaction();
    const startTime = process.hrtime.bigint();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
        .forUpdate()
        .first();
      if (!bookingTransaction) {
        throw new NoDataFoundException('Booking transaction not found');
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

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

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
          eventData: { bookingReference: onArrivalBookingReference },
          rewardsTransactionId: bookingTransaction.rewardsTransactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await trx.commit();

      if (rewardsTransactionId) {
        try {
          await RewardsBurnTransactionService.completeRewardPurchaseTransaction(rewardsTransactionId);
        } catch (error) {
          logger.error(
            { err: error, bookingTransactionId },
            `[onarrival] completeBookingTransaction failed for booking ${bookingTransactionId}, will be retried by reconciliation`,
          );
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
          transactionStatus: bookingTransaction.transactionStatus,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CONFIRMED,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, onArrivalBookingReference },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async handleBookingCancellation(bookingTransactionId: number, cancellationReason?: string): Promise<void> {
    const trx = await db.transaction();
    const startTime = process.hrtime.bigint();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
        .forUpdate()
        .first();
      if (!bookingTransaction) {
        throw new NoDataFoundException('Booking transaction not found');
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

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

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
          eventData: { cancellationReason },
          processedBy: 'SYSTEM',
        },
        trx,
      });

      await BookingCoinsManagementService.markCoinbackIneligible(bookingTransactionId, 'CANCELLED', trx);

      await trx.commit();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CANCELLED,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, cancellationReason },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          bookingStatus: bookingTransaction.bookingStatus,
        },
      });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_BOOKING_CANCELLED,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { bookingTransactionId, cancellationReason },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  public async getStatus(bookingTransactionId: number): Promise<{
    transactionStatus: BookingTransactionStatusEnum;
    bookingStatus: BookingStatusEnum;
    paymentStatus?: string;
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
}

export default new BookingPaymentCallbackService();
