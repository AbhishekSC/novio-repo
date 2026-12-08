/* eslint-disable @typescript-eslint/no-explicit-any */
import db from '@adonisjs/lucid/services/db';
import { type TransactionClientContract } from '@adonisjs/lucid/types/database';
import { DateTime } from 'luxon';
import BookingTransaction, { type BookingTransactionMetaType } from '#models/booking_transaction';
import RewardsSubTransaction from '#models/rewards_sub_transaction';
import IdempotencyKey, { IdempotencyRequestTypeEnum } from '#models/idempotency_key';
import {
  BookingTransactionStatusEnum,
  CoinsEarnedStatusEnum,
  RefundTypeEnum,
  RefundResultStatusEnum,
  PaymentGatewayEnum,
  PaymentRefundStatusEnum,
  BookingTimelineEventTypeEnum,
  BookingTimelineEventSourceEnum,
} from '#contracts/enums/on_arrival';
import {
  RewardsSubTransactionTypeEnum,
  RewardsSubTransactionPurposeEnum,
  RewardsSubTransactionStatusEnum,
  RewardsTransactionStatusEnum,
} from '#contracts/enums/rewards';
import { COINS_CONVERSION_RATE_PER_INR } from '#contracts/constants/on_arrival';
import UnProcessableException from '#exceptions/un_processable_exception';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import BookingTimelineService from '#services/booking_timeline_service';
import BookingCoinsManagementService from '#services/booking_coins_management_service';
import RewardsReadService from '#services/rewards_read_service';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import NovioApiClient from '#services/novio_api_client';
import OnArrivalOutboundWebhookService from '#services/onarrival_outbound_webhook_service';
import MonitoringService from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

const COINS_TO_CURRENCY_RATIO = 1 / COINS_CONVERSION_RATE_PER_INR;

type InitiateRefundDataType = {
  bookingTransactionId: number;
  cashRefund: number;
  coinsRefund: number;
  amountInCoins?: number;
  refundReason?: string;
  refundReference: string;
  idempotencyKey: string;
  customerId: number;
};

type RefundValidationResultType = {
  isValid: boolean;
  totalCashRefunded: number;
  totalCoinsRefunded: number;
  originalCash: number;
  originalCoins: number;
  message?: string;
};

type RefundResultType = {
  refundSubTransactionId: number;
  bookingTransactionId: number;
  refundReference: string;
  refundType: RefundTypeEnum;
  refundStatus: RefundResultStatusEnum;
  cashRefund: number;
  coinsRefund: number;
  coinsRefundValue: number;
  refundAmount: number;
  rrn: string;
  utr: string;
  initiatedAt: string;
  processedAt: string;
  completedAt: string;
  metadata?: Record<string, any>;
};

// Faithful port of customer-api's app/Services/OnArrival/BookingRefundService.ts.
// Covers: the customer/OnArrival-initiated refund flow (initiateRefund and its
// helpers), the queue-based gateway-refund-webhook completion
// (handleQueueBasedRefundCompleted, replacing customer-api's local
// handleQueueBasedRefundWebhook tail — markRefundAsCompleted + coin release +
// REFUNDED status + outbound webhook), and the automatic/non-customer-initiated
// gateway refund (handleAutoRefundSuccess, merging customer-api's
// handleAirpayRefundSuccess/handlePayuAutoRefundSuccess into one method since
// they were identical apart from which gateway triggered them). customer-api
// still owns: parsing the raw Airpay/PayU webhook payload, matching it against
// PaymentRefundRequestLog, and dispatching one of the two Kafka events above —
// see PaymentCallbackService.dispatchFlightBookingCallback's pattern.
// The actual cash-refund gateway execution (PaymentRefundQueue) bridges to
// customer-api via NovioApiClient.queuePaymentRefund, same shape as the payment-initiate bridge.
class BookingRefundService {
  private calculateAmountRefunded(refundDetails: Array<Record<string, any>>): number {
    return refundDetails.reduce((sum, refund) => sum + (refund.cashRefund ?? 0), 0);
  }

  // Mirrors customer-api's own check — a RewardsTransaction outside these
  // statuses (e.g. FAILED, from a HOLD-coins release) has no spent coins left
  // to refund, so the auto-refund path must only refund cash in that case.
  private isCoinRefundable(status: RewardsTransactionStatusEnum): boolean {
    return [
      RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
      RewardsTransactionStatusEnum.COMPLETED,
      RewardsTransactionStatusEnum.REFUND_INITIATED,
      RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
    ].includes(status);
  }

  public async validateRefund(
    bookingTransactionId: number,
    cashRefund: number,
    coinsRefund: number,
    trx?: TransactionClientContract,
  ): Promise<RefundValidationResultType> {
    const query = BookingTransaction.query();
    if (trx) {
      query.useTransaction(trx);
    }
    const bookingTransaction = await query.where('id', bookingTransactionId).first();

    if (!bookingTransaction) {
      throw new UnProcessableException(`Booking transaction not found for ID: ${bookingTransactionId}`);
    }

    const refundDetails = bookingTransaction.getRefundDetails();

    const totalCashRefunded = this.calculateAmountRefunded(refundDetails);
    const totalCoinsRefunded = refundDetails.reduce((sum, refund) => sum + (refund.coinsReleased ?? 0), 0);

    const originalCash = bookingTransaction.finalAmount;
    const originalCoins = bookingTransaction.coinsRedeemed;

    if (cashRefund + totalCashRefunded > originalCash) {
      return {
        isValid: false,
        totalCashRefunded,
        totalCoinsRefunded,
        originalCash,
        originalCoins,
        message: `Cash refund exceeds original. Original: ${originalCash}, Already refunded: ${totalCashRefunded}, Requested: ${cashRefund}`,
      };
    }

    if (coinsRefund + totalCoinsRefunded > originalCoins) {
      return {
        isValid: false,
        totalCashRefunded,
        totalCoinsRefunded,
        originalCash,
        originalCoins,
        message: `Coins refund exceeds original. Original: ${originalCoins}, Already refunded: ${totalCoinsRefunded}, Requested: ${coinsRefund}`,
      };
    }

    return { isValid: true, totalCashRefunded, totalCoinsRefunded, originalCash, originalCoins };
  }

  public async initiateRefund(data: InitiateRefundDataType): Promise<RefundResultType> {
    const trx = await db.transaction();

    try {
      const { existingResult, bookingTransaction } = await this.validateAndCheckIdempotency(data, trx);

      if (existingResult) {
        await trx.commit();
        return existingResult;
      }

      if (!bookingTransaction) {
        throw new UnProcessableException('Booking transaction not found');
      }

      this.validateBookingStatus(bookingTransaction);
      this.validateServiceFulfillment(bookingTransaction);

      const validation = await this.validateRefund(data.bookingTransactionId, data.cashRefund, data.coinsRefund, trx);
      if (!validation.isValid) {
        throw new UnProcessableException(validation.message || 'Invalid refund amount');
      }

      this.validateCoinConversion(data.coinsRefund, data.amountInCoins);

      if (!bookingTransaction.rewardsTransactionId) {
        throw new UnProcessableException('Rewards transaction ID not found');
      }

      const refundCalculations = this.calculateRefundAmounts(
        bookingTransaction,
        data.cashRefund,
        data.coinsRefund,
        data.amountInCoins,
        validation,
      );

      const refundSubTransaction = await this.createRefundSubTransaction(
        bookingTransaction.rewardsTransactionId,
        data.coinsRefund,
        data.bookingTransactionId,
        refundCalculations.totalRefundAmount,
        bookingTransaction.baseAmount,
        data.refundReference,
        bookingTransaction.customerId,
        trx,
      );

      // External HTTP call to CA — intentionally outside a row lock to avoid
      // holding DB locks during a potentially slow network call. The
      // processCashRefund call is idempotent (keyed by refundReference).
      const cashRefundResult = await this.processCashRefund(
        bookingTransaction.customerId,
        data.bookingTransactionId,
        bookingTransaction.paymentTransaction
          ? {
              id: bookingTransaction.transactionId,
              paymentGateway: bookingTransaction.paymentTransaction.paymentGateway as PaymentGatewayEnum,
            }
          : undefined,
        data.cashRefund,
        data.refundReference,
      );

      const refundStatus = this.determineRefundStatus(
        data.coinsRefund,
        data.cashRefund,
        cashRefundResult.isPaymentRefundSuccess,
      );

      refundSubTransaction.status =
        refundStatus === RefundResultStatusEnum.REFUND_SUCCESSFUL
          ? RewardsSubTransactionStatusEnum.COMPLETED
          : RewardsSubTransactionStatusEnum.IN_PROGRESS;
      refundSubTransaction.useTransaction(trx);
      await refundSubTransaction.save();

      const shouldMarkRefundInitiated = data.cashRefund > 0 && !cashRefundResult.isPaymentRefundSuccess;

      await this.updateBookingTransactionWithRefund(
        bookingTransaction,
        data,
        refundCalculations,
        refundSubTransaction,
        cashRefundResult,
        trx,
      );

      await bookingTransaction.refresh();
      const refundInitiatedEventType =
        refundCalculations.refundType === RefundTypeEnum.PARTIAL
          ? BookingTimelineEventTypeEnum.PARTIAL_REFUND_INITIATED
          : BookingTimelineEventTypeEnum.REFUND_INITIATED;
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: refundInitiatedEventType,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.REFUND,
          coinsEarnedStatus: bookingTransaction.coinsEarnedStatus,
          eventData: {
            refund: {
              refundReference: data.refundReference,
              refundType: refundCalculations.refundType,
              totalRefundAmount: refundCalculations.totalRefundAmount,
              cashRefund: data.cashRefund,
              coinsRefund: data.coinsRefund,
              coinsRefundValue: refundCalculations.coinsRefundValue,
              refundReason: data.refundReason,
            },
          },
          transactionId: bookingTransaction.transactionId,
          processedBy: 'SYSTEM',
        },
        trx,
      });

      if (refundCalculations.willBeFullyRefunded) {
        await BookingCoinsManagementService.markCoinbackIneligible(data.bookingTransactionId, 'FULL_REFUND', trx);
      }

      const result = this.buildRefundResult(
        refundSubTransaction,
        bookingTransaction,
        data,
        refundCalculations.refundType,
        refundStatus,
        data.cashRefund,
        data.coinsRefund,
        refundCalculations.coinsRefundValue,
        refundCalculations.totalRefundAmount,
      );

      await this.storeIdempotencyKey(data.customerId, data.idempotencyKey, data.bookingTransactionId, result, trx);

      await trx.commit();

      if (shouldMarkRefundInitiated && bookingTransaction.rewardsTransactionId) {
        await RewardsBurnTransactionService.markOnArrivalRefundInitiated(bookingTransaction.rewardsTransactionId);
      }

      await OnArrivalOutboundWebhookService.sendRefundWebhook(
        {
          refundId: data.refundReference,
          paymentId: bookingTransaction.id.toString(),
          status: result.refundStatus,
          refundAmount: refundCalculations.totalRefundAmount,
          cashRefunded: data.cashRefund,
          coinsRefunded: data.coinsRefund,
          coinsRefundedValue: refundCalculations.coinsRefundValue,
          refundGateway:
            (bookingTransaction.paymentTransaction?.paymentGateway as PaymentGatewayEnum) ?? PaymentGatewayEnum.AIRPAY,
          isPartialRefund: refundCalculations.refundType === RefundTypeEnum.PARTIAL,
          createdAt: result.initiatedAt,
          metadata: { refundReason: data.refundReason },
        },
        bookingTransaction.customerId,
      );

      return result;
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  public async getRefundByRefundId(
    bookingTransactionId: number,
    refundId: string,
  ): Promise<Record<string, any> | null> {
    const bookingTransaction = await BookingTransaction.query()
      .where('id', bookingTransactionId)
      .preload('paymentTransaction')
      .first();

    if (!bookingTransaction) {
      return null;
    }

    const refundDetails = bookingTransaction.getRefundDetails();
    const refund = refundDetails.find((r) => r.refundReference === refundId);
    if (!refund) {
      return null;
    }

    const isCashRefundComplete =
      (refund.cashRefund ?? 0) === 0 || refund.refundStatus === PaymentRefundStatusEnum.SUCCESS;
    const isFullyRefunded = refund.refundType === RefundTypeEnum.FULL && isCashRefundComplete;

    return {
      refundId: refund.refundReference ?? '',
      paymentId: bookingTransactionId.toString(),
      status: isCashRefundComplete ? RefundResultStatusEnum.REFUND_SUCCESSFUL : RefundResultStatusEnum.REFUND_INITIATED,
      refundAmount: refund.refundAmount ?? 0,
      cashRefunded: refund.cashRefund ?? 0,
      coinsRefunded: refund.coinsReleased ?? 0,
      coinsRefundedValue: refund.coinsReleased ?? 0,
      refundGateway:
        refund.triggeredBy === PaymentGatewayEnum.PAYU ? PaymentGatewayEnum.PAYU : PaymentGatewayEnum.AIRPAY,
      isPartialRefund: refund.refundType === RefundTypeEnum.PARTIAL,
      createdAt: refund.refundDate ?? '',
      refundedAt: isCashRefundComplete ? (refund.refundDate ?? undefined) : undefined,
      completedAt: isFullyRefunded ? refund.refundDate : undefined,
    };
  }

  public async getTotalRefunded(
    bookingTransactionId: number,
  ): Promise<{ totalCashRefunded: number; totalCoinsRefunded: number }> {
    const bookingTransaction = await BookingTransaction.find(bookingTransactionId);
    if (!bookingTransaction) {
      throw new NoDataFoundException('Booking transaction not found');
    }

    const refundDetails = bookingTransaction.getRefundDetails();
    const totalCashRefunded = bookingTransaction.getRefundedCashAmount();
    const totalCoinsRefunded = refundDetails.reduce((sum, refund) => sum + (refund.coinsReleased ?? 0), 0);

    return { totalCashRefunded, totalCoinsRefunded };
  }

  public async markRefundAsCompleted(bookingTransactionId: number, refundReference: string): Promise<void> {
    const trx = await db.transaction();

    try {
      const bookingTransaction = await BookingTransaction.query({ client: trx })
        .where('id', bookingTransactionId)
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
      if (refundDetail.paymentRefundRequestLogId) {
        refundDetails[refundIndex].refundStatus = PaymentRefundStatusEnum.SUCCESS;
        refundDetails[refundIndex].refundCompletedAt = DateTime.now().toISO();
      } else {
        refundDetails[refundIndex].airpayRefundStatus = PaymentRefundStatusEnum.SUCCESS;
        refundDetails[refundIndex].airpayRefundCompletedAt = DateTime.now().toISO();
      }

      const subTransactionId = refundDetails[refundIndex].subTransactionId;
      if (subTransactionId) {
        await RewardsSubTransaction.query({ client: trx })
          .where('id', subTransactionId)
          .update({ status: RewardsSubTransactionStatusEnum.COMPLETED });
      }

      bookingTransaction.meta = {
        ...bookingTransaction.getMeta(),
        refundDetails,
      } as BookingTransactionMetaType;
      bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);
      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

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
          transactionId: bookingTransaction.transactionId,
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

  // Replaces the tail of customer-api's handleQueueBasedRefundWebhook (the
  // part that ran AFTER its local markRefundAsCompleted call) — this service's
  // own markRefundAsCompleted already covers the subTransaction-completion +
  // timeline-event piece; this adds the coin release, REFUNDED status
  // check, rewards-transaction alignment, and outbound webhook that used to
  // run against a local BookingTransaction customer-api can no longer read.
  public async handleQueueBasedRefundCompleted(bookingTransactionId: number, refundReference: string): Promise<void> {
    try {
      await this.markRefundAsCompleted(bookingTransactionId, refundReference);

      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .preload('paymentTransaction')
        .first();
      if (!bookingTransaction) {
        MonitoringService.logMetric({
          code: MonitoringCode.ON_ARRIVAL_REFUND_COMPLETED,
          status: 'error',
          payload: { bookingTransactionId, refundReference },
          error: { message: 'Booking transaction not found after marking refund as completed' },
        });
        return;
      }

      const refundDetails = bookingTransaction.getRefundDetails();
      const refund = refundDetails.find((r) => r.refundReference === refundReference);
      if (!refund) {
        MonitoringService.logMetric({
          code: MonitoringCode.ON_ARRIVAL_REFUND_COMPLETED,
          status: 'error',
          payload: { bookingTransactionId, refundReference },
          error: { message: 'Refund detail not found after marking refund as completed' },
        });
        return;
      }

      if (bookingTransaction.rewardsTransactionId) {
        const totalAlreadyRefunded = refundDetails
          .filter((r) => r.refundReference !== refundReference)
          .reduce((sum, r) => sum + (r.refundAmount ?? 0), 0);

        await BookingCoinsManagementService.refundSpentCoins(
          bookingTransaction.rewardsTransactionId,
          refund.coinsReleased ?? 0,
          {
            totalRefundAmount: refund.refundAmount ?? 0,
            totalAlreadyRefunded,
            originalAmount: bookingTransaction.baseAmount,
            refundReference,
          },
        );

        if ((refund.coinsReleased ?? 0) > 0) {
          bookingTransaction.coinsRefunded = (bookingTransaction.coinsRefunded || 0) + (refund.coinsReleased ?? 0);
          await bookingTransaction.save();
        }
      }

      const allRefundsComplete = refundDetails.every(
        (r) => (!r.paymentRefundRequestLogId && !r.triggeredBy) || r.refundStatus === PaymentRefundStatusEnum.SUCCESS,
      );
      if (allRefundsComplete && bookingTransaction.transactionStatus !== BookingTransactionStatusEnum.REFUNDED) {
        await BookingTransaction.query()
          .where('id', bookingTransaction.id)
          .update({ transactionStatus: BookingTransactionStatusEnum.REFUNDED });
      }

      if (allRefundsComplete && bookingTransaction.rewardsTransactionId) {
        await RewardsBurnTransactionService.forceFullyRefundedStatus(bookingTransaction.rewardsTransactionId);
      }

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_COMPLETED,
        status: 'success',
        payload: { bookingTransactionId, refundReference },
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
        await OnArrivalOutboundWebhookService.sendRefundWebhook(
          {
            refundId: refund.refundReference || '',
            paymentId: bookingTransaction.id.toString(),
            status: RefundResultStatusEnum.REFUND_SUCCESSFUL,
            refundAmount: refund.refundAmount ?? 0,
            cashRefunded: refund.cashRefund ?? 0,
            coinsRefunded: refund.coinsReleased ?? 0,
            coinsRefundedValue: (refund.coinsReleased ?? 0) / COINS_TO_CURRENCY_RATIO,
            refundGateway:
              (bookingTransaction.paymentTransaction?.paymentGateway as PaymentGatewayEnum) ??
              PaymentGatewayEnum.AIRPAY,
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
          code: MonitoringCode.ON_ARRIVAL_REFUND_COMPLETED,
          status: 'error',
          payload: { bookingTransactionId, refundReference },
          error: {
            message: webhookError instanceof Error ? webhookError.message : String(webhookError),
          },
        });
      }
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_COMPLETED,
        status: 'error',
        payload: { bookingTransactionId, refundReference },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      throw error;
    }
  }

  // Replaces customer-api's handleAirpayRefundSuccess/handlePayuAutoRefundSuccess
  // (identical apart from which gateway triggered them and how the gateway's
  // own transaction id was extracted — that extraction stays customer-api-side,
  // which computes internalRefundLogId before dispatching here). Handles a
  // gateway-triggered refund with NO matching PaymentRefundRequestLog (so,
  // unlike handleQueueBasedRefundCompleted, there's no existing "initiated"
  // refundDetail entry to complete — this appends a brand-new one directly).
  public async handleAutoRefundSuccess(
    bookingTransactionId: number,
    triggeredBy: 'AIRPAY' | 'PAYU',
    internalRefundLogId: string,
    refundReason: string,
  ): Promise<void> {
    const trx = await db.transaction();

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

      const meta = bookingTransaction.getMeta();
      const refundDetails = bookingTransaction.getRefundDetails();

      const alreadyProcessed = refundDetails.some((refund) => refund.internalRefundLogId === internalRefundLogId);
      if (alreadyProcessed) {
        await trx.rollback();
        return;
      }

      const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      if (!rewardsTransactionId) {
        throw new UnProcessableException('Rewards transaction ID not found');
      }

      const remoteStatus = await RewardsBurnTransactionService.getTransactionStatus(rewardsTransactionId);
      const coinsAlreadySettled = !this.isCoinRefundable(remoteStatus);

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

      const coinsToRefundValue = coinsToRefund / COINS_TO_CURRENCY_RATIO;
      const totalRefundAmount = cashToRefund + coinsToRefundValue;

      const totalCoinsRefundedValue = totalCoinsRefunded / COINS_TO_CURRENCY_RATIO;
      const totalAlreadyRefunded = totalCashRefunded + totalCoinsRefundedValue;

      const customerBalance = await RewardsReadService.getCustomerRewardsBalance(bookingTransaction.customerId);
      const balanceBefore = customerBalance.coins + customerBalance.promoCoins;
      const balanceAfter = balanceBefore + coinsToRefund;

      const refundReference = `${triggeredBy}_AUTO_${bookingTransaction.transactionId}_${DateTime.now().toMillis()}`;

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
          refundId: refundReference,
          meta: {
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
        refundReference,
        subTransactionId: refundSubTransaction.id,
        internalRefundLogId,
        refundReason,
        triggeredBy,
        refundStatus: PaymentRefundStatusEnum.SUCCESS,
        refundCompletedAt: DateTime.now().toISO(),
      });

      bookingTransaction.meta = { ...meta, refundDetails } as BookingTransactionMetaType;
      bookingTransaction.transactionStatus = BookingTransactionStatusEnum.REFUNDED;
      bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);

      if (coinsToRefund > 0) {
        bookingTransaction.coinsRefunded = (bookingTransaction.coinsRefunded || 0) + coinsToRefund;
      }

      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

      await trx.commit();

      await BookingCoinsManagementService.refundSpentCoins(rewardsTransactionId, coinsToRefund, {
        totalRefundAmount,
        totalAlreadyRefunded,
        originalAmount: bookingTransaction.baseAmount,
        refundReference,
      });

      await RewardsBurnTransactionService.forceFullyRefundedStatus(rewardsTransactionId);

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_AUTO_REFUND_SUCCESS,
        status: 'success',
        payload: { bookingTransactionId, triggeredBy },
        response: {
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          cashToRefund,
          coinsToRefund,
          totalRefundAmount,
          transactionStatus: bookingTransaction.transactionStatus,
          triggeredBy,
        },
      });

      const refundDetail = refundDetails[refundDetails.length - 1];
      try {
        await OnArrivalOutboundWebhookService.sendRefundWebhook(
          {
            refundId: refundDetail.refundReference || '',
            paymentId: bookingTransaction.id.toString(),
            status: RefundResultStatusEnum.REFUND_SUCCESSFUL,
            refundAmount: totalRefundAmount,
            cashRefunded: cashToRefund,
            coinsRefunded: coinsToRefund,
            coinsRefundedValue: coinsToRefundValue,
            refundGateway: triggeredBy === 'PAYU' ? PaymentGatewayEnum.PAYU : PaymentGatewayEnum.AIRPAY,
            isPartialRefund: false,
            createdAt: refundDetail.refundDate || '',
            refundedAt: refundDetail.refundDate,
            completedAt: refundDetail.refundDate,
            metadata: {
              refundReference: refundDetail.refundReference,
              refundSubTransactionId: refundSubTransaction.id,
              refundReason,
              internalRefundLogId,
              triggeredBy,
              originalAmount: bookingTransaction.finalAmount,
            },
            refundSubTransactionId: refundSubTransaction.id,
          },
          bookingTransaction.customerId,
        );
      } catch (webhookError) {
        MonitoringService.logMetric({
          code: MonitoringCode.ON_ARRIVAL_AUTO_REFUND_SUCCESS,
          status: 'error',
          payload: { bookingTransactionId, triggeredBy },
          error: {
            message: webhookError instanceof Error ? webhookError.message : String(webhookError),
          },
        });
      }
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_AUTO_REFUND_SUCCESS,
        status: 'error',
        payload: { bookingTransactionId, triggeredBy },
        error: { message: error instanceof Error ? error.message : String(error) },
      });
      await trx.rollback();
      throw error;
    }
  }

  private async validateAndCheckIdempotency(
    data: InitiateRefundDataType,
    trx: TransactionClientContract,
  ): Promise<{ existingResult?: RefundResultType; bookingTransaction?: BookingTransaction }> {
    const existingIdempotencyKey = await IdempotencyKey.query({ client: trx })
      .where('idempotencyKey', data.idempotencyKey)
      .where('customerId', data.customerId)
      .where('requestType', IdempotencyRequestTypeEnum.REFUND)
      .forUpdate()
      .first();

    if (existingIdempotencyKey) {
      return { existingResult: existingIdempotencyKey.responseData as RefundResultType };
    }

    const bookingTransaction = await BookingTransaction.query({ client: trx })
      .where('id', data.bookingTransactionId)
      .preload('paymentTransaction')
      .forUpdate()
      .first();

    if (!bookingTransaction) {
      throw new UnProcessableException(`Booking transaction not found for ID: ${data.bookingTransactionId}`);
    }

    const refundDetails = bookingTransaction.getRefundDetails();
    const existingRefund = refundDetails.find((refund) => refund.refundReference === data.refundReference);

    if (existingRefund) {
      const cachedResult = this.buildRefundResultFromExisting(bookingTransaction, existingRefund);
      await this.storeIdempotencyKey(
        data.customerId,
        data.idempotencyKey,
        data.bookingTransactionId,
        cachedResult,
        trx,
      );
      return { existingResult: cachedResult };
    }

    return { bookingTransaction };
  }

  private buildRefundResultFromExisting(
    bookingTransaction: BookingTransaction,
    existingRefund: Record<string, any>,
  ): RefundResultType {
    const rrn = bookingTransaction.getAirpayRRN();

    return {
      refundSubTransactionId: existingRefund.subTransactionId ?? 0,
      bookingTransactionId: bookingTransaction.id,
      refundReference: existingRefund.refundReference ?? '',
      refundType: existingRefund.refundType as RefundTypeEnum,
      refundStatus:
        existingRefund.refundStatus === PaymentRefundStatusEnum.SUCCESS
          ? RefundResultStatusEnum.REFUND_SUCCESSFUL
          : RefundResultStatusEnum.REFUND_INITIATED,
      cashRefund: existingRefund.cashRefund ?? 0,
      coinsRefund: existingRefund.coinsReleased ?? 0,
      coinsRefundValue: existingRefund.coinsReleased ?? 0,
      refundAmount: existingRefund.refundAmount ?? 0,
      rrn,
      utr: bookingTransaction.getResolvedUtr(),
      initiatedAt: existingRefund.refundDate ?? '',
      processedAt: existingRefund.refundDate ?? '',
      completedAt: existingRefund.refundType === RefundTypeEnum.FULL ? (existingRefund.refundDate ?? '') : '',
      metadata: existingRefund.refundReason ? { refundReason: existingRefund.refundReason } : undefined,
    };
  }

  // The booking-row forUpdate() lock in validateAndCheckIdempotency already
  // prevents two concurrent initiateRefund calls from double-processing the
  // SAME refund (confirmed: only one real cash-refund request ever reaches
  // customer-api) — but a legitimate concurrent retry with the same
  // idempotencyKey can still race past the EARLIER idempotency-key existence
  // check (which runs before the lock is acquired) and both land here. Since
  // whichever caller reaches this point has already computed a result that's
  // safe to return either way (the "existingRefund" branch builds it FROM
  // the already-committed data, not from fresh work), a duplicate-key
  // collision here just means someone else already recorded the same
  // outcome — not a real error, so it's swallowed rather than crashing the
  // caller with a raw 500 for what is, from the client's perspective, a
  // textbook correct idempotent retry.
  private async storeIdempotencyKey(
    customerId: number,
    idempotencyKey: string,
    bookingTransactionId: number,
    result: RefundResultType,
    trx: TransactionClientContract,
  ): Promise<void> {
    try {
      // A real Postgres statement error aborts the WHOLE enclosing
      // transaction, not just this insert — trx.transaction() here opens a
      // SAVEPOINT instead of a fresh transaction (same connection, already
      // inside trx), so only this insert's failure rolls back, leaving the
      // caller's outer trx.commit() right after this still valid.
      await trx.transaction(async (savepoint) => {
        await IdempotencyKey.create(
          {
            customerId,
            idempotencyKey,
            requestType: IdempotencyRequestTypeEnum.REFUND,
            referenceId: bookingTransactionId.toString(),
            responseData: result,
            responseStatusCode: 200,
            expiresAt: DateTime.now().plus({ hours: 24 }),
          },
          { client: savepoint },
        );
      });
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code !== '23505') {
        throw error;
      }
    }
  }

  private validateBookingStatus(bookingTransaction: BookingTransaction): void {
    if (
      ![
        BookingTransactionStatusEnum.PAYMENT_SUCCESS,
        BookingTransactionStatusEnum.SUCCESS,
        BookingTransactionStatusEnum.REFUNDED,
        BookingTransactionStatusEnum.REFUND_INITIATED,
      ].includes(bookingTransaction.transactionStatus)
    ) {
      throw new UnProcessableException('Only successful bookings can be refunded');
    }
  }

  private validateServiceFulfillment(bookingTransaction: BookingTransaction): void {
    if (!bookingTransaction.fulfillmentDate) {
      return;
    }

    const now = DateTime.now().startOf('day');
    const fulfillmentDate = bookingTransaction.fulfillmentDate.startOf('day');

    if (fulfillmentDate < now) {
      throw new UnProcessableException(
        `Refund cannot be processed for fulfilled services. Flight was completed on ${bookingTransaction.fulfillmentDate.toFormat('yyyy-MM-dd')}`,
      );
    }
  }

  private validateCoinConversion(coinsRefund: number, amountInCoins?: number): void {
    if (coinsRefund > 0 && amountInCoins !== undefined) {
      const expectedAmountInCoins = Math.round(coinsRefund * COINS_CONVERSION_RATE_PER_INR * 100) / 100;
      const actualAmountInCoins = Math.round(amountInCoins * 100) / 100;

      if (Math.abs(expectedAmountInCoins - actualAmountInCoins) > 0.01) {
        throw new UnProcessableException(
          `Invalid coin conversion for refund: ${coinsRefund} coins should equal ₹${expectedAmountInCoins}, but received ₹${actualAmountInCoins}`,
        );
      }
    }
  }

  private calculateRefundAmounts(
    bookingTransaction: BookingTransaction,
    cashRefund: number,
    coinsRefund: number,
    amountInCoins: number | undefined,
    validation: RefundValidationResultType,
  ): {
    coinsRefundValue: number;
    totalRefundAmount: number;
    totalAlreadyRefunded: number;
    willBeFullyRefunded: boolean;
    refundType: RefundTypeEnum;
  } {
    const coinsRefundValue = amountInCoins ?? coinsRefund / COINS_TO_CURRENCY_RATIO;
    const totalRefundAmount = cashRefund + coinsRefundValue;
    const originalTotal = bookingTransaction.baseAmount;

    const totalCashAlreadyRefunded = validation.totalCashRefunded;
    const totalCoinsValueAlreadyRefunded = validation.totalCoinsRefunded;
    const totalAlreadyRefunded = totalCashAlreadyRefunded + totalCoinsValueAlreadyRefunded;

    const willBeFullyRefunded = totalRefundAmount + totalAlreadyRefunded >= originalTotal;
    const refundType = willBeFullyRefunded ? RefundTypeEnum.FULL : RefundTypeEnum.PARTIAL;

    return {
      coinsRefundValue,
      totalRefundAmount,
      totalAlreadyRefunded,
      willBeFullyRefunded,
      refundType,
    };
  }

  private async createRefundSubTransaction(
    rewardsTransactionId: number,
    coinsRefund: number,
    bookingTransactionId: number,
    totalRefundAmount: number,
    originalTotal: number,
    refundReference: string,
    customerId: number,
    trx: TransactionClientContract,
  ): Promise<RewardsSubTransaction> {
    const latestSubTransaction = await RewardsSubTransaction.query({ client: trx })
      .where('rewardsTransactionId', rewardsTransactionId)
      .orderBy('createdAt', 'desc')
      .first();

    const balanceBefore = latestSubTransaction
      ? (latestSubTransaction.balanceAfter ?? 0)
      : await (async (): Promise<number> => {
          const balance = await RewardsReadService.getCustomerRewardsBalance(customerId);
          return balance.coins + balance.promoCoins;
        })();
    const balanceAfter = balanceBefore + coinsRefund;

    return RewardsSubTransaction.create(
      {
        customerId,
        bookingTransactionId,
        rewardsTransactionId,
        type: RewardsSubTransactionTypeEnum.CREDIT,
        purpose: RewardsSubTransactionPurposeEnum.REFUND,
        status: RewardsSubTransactionStatusEnum.IN_PROGRESS,
        coins: coinsRefund,
        balanceBefore,
        balanceAfter,
        refundId: refundReference,
        meta: {
          refundPercentage: Math.round((totalRefundAmount / originalTotal) * 100),
          refundAmount: totalRefundAmount,
          refundDate: DateTime.now().toISO() || '',
        },
      },
      { client: trx },
    );
  }

  private async processCashRefund(
    customerId: number,
    bookingTransactionId: number,
    paymentTransaction: { id: number | null; paymentGateway?: PaymentGatewayEnum } | undefined,
    cashRefund: number,
    refundReference: string,
  ): Promise<{
    isPaymentRefundSuccess: boolean;
    internalRefundLogId?: string;
    paymentRefundRequestLogId?: number;
    refundStatus?: PaymentRefundStatusEnum;
  }> {
    if (cashRefund > 0 && paymentTransaction) {
      const { paymentRefundRequestLogId } = await NovioApiClient.queuePaymentRefund({
        customerId,
        bookingTransactionId,
        transactionId: paymentTransaction.id as number,
        refundReference,
        requestedAmount: cashRefund,
        paymentGateway: paymentTransaction.paymentGateway,
      });

      return {
        isPaymentRefundSuccess: false,
        internalRefundLogId: `REFUND_LOG_${paymentRefundRequestLogId}`,
        paymentRefundRequestLogId,
        refundStatus: PaymentRefundStatusEnum.PENDING,
      };
    }

    if (cashRefund === 0) {
      return { isPaymentRefundSuccess: true, refundStatus: PaymentRefundStatusEnum.SUCCESS };
    }

    return { isPaymentRefundSuccess: false };
  }

  private determineRefundStatus(
    coinsRefund: number,
    cashRefund: number,
    isPaymentRefundSuccess: boolean,
  ): RefundResultStatusEnum {
    const isRefundSuccessful = (coinsRefund === 0 || coinsRefund > 0) && (cashRefund === 0 || isPaymentRefundSuccess);
    return isRefundSuccessful ? RefundResultStatusEnum.REFUND_SUCCESSFUL : RefundResultStatusEnum.REFUND_INITIATED;
  }

  private async updateBookingTransactionWithRefund(
    bookingTransaction: BookingTransaction,
    data: InitiateRefundDataType,
    refundCalculations: {
      refundType: RefundTypeEnum;
      totalRefundAmount: number;
      willBeFullyRefunded: boolean;
    },
    refundSubTransaction: RewardsSubTransaction,
    cashRefundResult: {
      internalRefundLogId?: string;
      paymentRefundRequestLogId?: number;
      refundStatus?: PaymentRefundStatusEnum;
    },
    trx: TransactionClientContract,
  ): Promise<void> {
    const meta = bookingTransaction.getMeta();
    const refundDetails = bookingTransaction.getRefundDetails();

    const coinsEarnedReduction = this.calculateCoinsEarnedReduction(
      bookingTransaction,
      refundCalculations.totalRefundAmount,
    );

    const isPayu = bookingTransaction.paymentTransaction?.paymentGateway === PaymentGatewayEnum.PAYU;

    refundDetails.push({
      refundType: refundCalculations.refundType,
      refundAmount: refundCalculations.totalRefundAmount,
      refundPercentage: Math.round((refundCalculations.totalRefundAmount / bookingTransaction.baseAmount) * 100),
      refundDate: DateTime.now().toISO(),
      coinsReleased: data.coinsRefund,
      coinsBurned: 0,
      cashRefund: data.cashRefund,
      refundReference: data.refundReference,
      subTransactionId: refundSubTransaction.id,
      internalRefundLogId: cashRefundResult.internalRefundLogId,
      refundReason: data.refundReason,
      ...(isPayu
        ? {
            paymentRefundRequestLogId: cashRefundResult.paymentRefundRequestLogId,
            refundStatus: cashRefundResult.refundStatus,
            refundRequestedAt: DateTime.now().toISO(),
          }
        : {
            airpayRefundRequestLogId: cashRefundResult.paymentRefundRequestLogId,
            airpayRefundStatus: cashRefundResult.refundStatus,
            airpayRefundRequestedAt: DateTime.now().toISO(),
          }),
      coinsEarnedReduction,
      coinsEarnedReductionApplied: false,
    });

    bookingTransaction.meta = { ...meta, refundDetails } as BookingTransactionMetaType;
    bookingTransaction.transactionStatus = BookingTransactionStatusEnum.REFUND_INITIATED;
    bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);

    bookingTransaction.useTransaction(trx);
    await bookingTransaction.save();
    await bookingTransaction.refresh();
  }

  private calculateCoinsEarnedReduction(bookingTransaction: BookingTransaction, refundAmount: number): number {
    const meta = bookingTransaction.getMeta();
    const earnCampaign = meta.selectedCampaigns?.earnCampaign;

    if (!earnCampaign || !earnCampaign.percentagePerBooking) {
      return 0;
    }

    if (bookingTransaction.coinsEarned <= 0) {
      return 0;
    }

    const percentagePerBooking = earnCampaign.percentagePerBooking / 100;
    const coinsEarnedReduction = Math.floor(refundAmount * percentagePerBooking * COINS_CONVERSION_RATE_PER_INR);

    const refundDetails = bookingTransaction.getRefundDetails();
    const alreadyReduced = refundDetails
      .filter((r) => r.coinsEarnedReductionApplied)
      .reduce((sum, r) => sum + (r.coinsEarnedReduction ?? 0), 0);
    const remainingCoinsEarned = bookingTransaction.coinsEarned - alreadyReduced;

    return Math.min(coinsEarnedReduction, Math.max(0, remainingCoinsEarned));
  }

  public async applyCoinsEarnedReduction(
    bookingTransaction: BookingTransaction,
    refund: {
      refundReference?: string;
      coinsEarnedReduction?: number;
      coinsEarnedReductionApplied?: boolean;
    },
  ): Promise<void> {
    if (refund.coinsEarnedReductionApplied || !refund.coinsEarnedReduction || refund.coinsEarnedReduction <= 0) {
      return;
    }

    const coinsEarnedStatus = bookingTransaction.coinsEarnedStatus;
    const reduction = refund.coinsEarnedReduction;

    if (coinsEarnedStatus === CoinsEarnedStatusEnum.PENDING) {
      bookingTransaction.coinsEarned = Math.max(0, bookingTransaction.coinsEarned - reduction);
    } else if (coinsEarnedStatus === CoinsEarnedStatusEnum.CREDITED) {
      if (bookingTransaction.rewardsTransactionId) {
        await BookingCoinsManagementService.clawbackCreditedCoins(
          bookingTransaction.rewardsTransactionId,
          reduction,
          `Partial refund: ${refund.refundReference}`,
        );
      }
    }

    const refundDetails = bookingTransaction.getRefundDetails();
    const targetRefund = refundDetails.find((r) => r.refundReference === refund.refundReference);
    if (targetRefund) {
      targetRefund.coinsEarnedReductionApplied = true;
    }

    bookingTransaction.meta = {
      ...bookingTransaction.getMeta(),
      refundDetails,
    } as BookingTransactionMetaType;
    bookingTransaction.amountRefunded = this.calculateAmountRefunded(refundDetails);

    await bookingTransaction.save();
  }

  private buildRefundResult(
    refundSubTransaction: RewardsSubTransaction,
    bookingTransaction: BookingTransaction,
    data: InitiateRefundDataType,
    refundType: RefundTypeEnum,
    refundStatus: RefundResultStatusEnum,
    cashRefund: number,
    coinsRefund: number,
    coinsRefundValue: number,
    totalRefundAmount: number,
  ): RefundResultType {
    const rrn = bookingTransaction.getAirpayRRN();
    const now = DateTime.now().toISO() ?? '';

    return {
      refundSubTransactionId: refundSubTransaction.id,
      bookingTransactionId: data.bookingTransactionId,
      refundReference: data.refundReference,
      refundType,
      refundStatus,
      cashRefund,
      coinsRefund,
      coinsRefundValue,
      refundAmount: totalRefundAmount,
      rrn,
      utr: bookingTransaction.getResolvedUtr(),
      initiatedAt: now,
      processedAt: now,
      completedAt: refundType === RefundTypeEnum.FULL ? now : '',
      metadata: data.refundReason ? { refundReason: data.refundReason } : undefined,
    };
  }
}

export default new BookingRefundService();
