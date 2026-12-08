import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import BookingPaymentCallbackService from '#services/booking_payment_callback_service';
import BookingRefundService from '#services/booking_refund_service';
import logger from '@adonisjs/core/services/logger';

export enum BookingPaymentCallbackEventTypeEnum {
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  PAYMENT_FAILURE = 'PAYMENT_FAILURE',
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
  // A delayed/duplicate gateway webhook reported Success after the booking
  // was already marked FAILED/CANCELLED — customer-api already initiated the
  // real cash refund (Payment domain) by the time this fires; this just
  // routes the booking-side refund-initiated bookkeeping across the service
  // boundary, closing the same local-table-gate gap the other 3 event types
  // already had fixed.
  PAYMENT_REFUND_INITIATED = 'PAYMENT_REFUND_INITIATED',
  // Payment gateway confirmed a customer/OnArrival-initiated refund (matched
  // against customer-api's PaymentRefundRequestLog via FIFO) actually landed —
  // completes the refundDetail entry BookingRefundService.initiateRefund
  // already wrote, releases coins, and flips REFUNDED once every refund on
  // the booking is confirmed.
  REFUND_COMPLETED = 'REFUND_COMPLETED',
  // Payment gateway refunded money with NO matching PaymentRefundRequestLog —
  // an automatic/gateway-side refund customer-api never requested. Appends a
  // brand-new refundDetail entry directly (there's nothing to "complete").
  AUTO_REFUND_SUCCESS = 'AUTO_REFUND_SUCCESS',
}

export type BookingPaymentCallbackPayloadType = {
  bookingTransactionId: number;
  eventType: BookingPaymentCallbackEventTypeEnum;
  failureReason?: string;
  // Gateway-confirmed RRN, carried along the same trip instead of customer-api
  // writing it to its own (orphaned, for post-migration bookings) local
  // BookingTransaction row. Optional since not every gateway response has one.
  rrn?: string;
  // REFUND_COMPLETED only — identifies which refundDetail entry to complete.
  refundReference?: string;
  // AUTO_REFUND_SUCCESS only — which gateway triggered it, the idempotency
  // key customer-api derived from that gateway's own transaction id (computed
  // there since it reads PaymentTransaction.meta, which doesn't exist here),
  // and a human-readable reason for the refundDetail entry.
  triggeredBy?: 'AIRPAY' | 'PAYU';
  internalRefundLogId?: string;
  refundReason?: string;
};

// Replaces the direct same-process PaymentCallbackService calls
// AirpayService/PayuService used to make in customer-api — BookingTransaction
// lives here now, so the gateway webhook's outcome has to cross a service
// boundary. The handlers themselves (handlePaymentSuccess/Failure/Timeout)
// are already idempotent (status-guard checks), so a redelivered event is a
// safe no-op.
export class BookingPaymentCallbackHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.BOOKING_PAYMENT_CALLBACK;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as BookingPaymentCallbackPayloadType;
    if (!payload.bookingTransactionId || !payload.eventType) {
      return true;
    }

    try {
      switch (payload.eventType) {
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_SUCCESS:
          await BookingPaymentCallbackService.handlePaymentSuccess(payload.bookingTransactionId, payload.rrn);
          break;
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_FAILURE:
          await BookingPaymentCallbackService.handlePaymentFailure(
            payload.bookingTransactionId,
            payload.failureReason,
            payload.rrn,
          );
          break;
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_TIMEOUT:
          await BookingPaymentCallbackService.handlePaymentTimeout(payload.bookingTransactionId, payload.rrn);
          break;
        case BookingPaymentCallbackEventTypeEnum.PAYMENT_REFUND_INITIATED:
          await BookingPaymentCallbackService.handlePaymentRefundInitiated(
            payload.bookingTransactionId,
            payload.failureReason,
          );
          break;
        case BookingPaymentCallbackEventTypeEnum.REFUND_COMPLETED:
          if (!payload.refundReference) {
            logger.error(
              { bookingTransactionId: payload.bookingTransactionId },
              '[BookingPaymentCallbackHandler] REFUND_COMPLETED missing refundReference',
            );
            break;
          }
          await BookingRefundService.handleQueueBasedRefundCompleted(
            payload.bookingTransactionId,
            payload.refundReference,
          );
          break;
        case BookingPaymentCallbackEventTypeEnum.AUTO_REFUND_SUCCESS:
          if (!payload.triggeredBy || !payload.internalRefundLogId) {
            logger.error(
              { bookingTransactionId: payload.bookingTransactionId },
              '[BookingPaymentCallbackHandler] AUTO_REFUND_SUCCESS missing triggeredBy/internalRefundLogId',
            );
            break;
          }
          await BookingRefundService.handleAutoRefundSuccess(
            payload.bookingTransactionId,
            payload.triggeredBy,
            payload.internalRefundLogId,
            payload.refundReason ?? 'Automatic refund triggered by payment gateway',
          );
          break;
        default:
          logger.error(
            { bookingTransactionId: payload.bookingTransactionId, eventType: payload.eventType },
            `[BookingPaymentCallbackHandler] Unknown eventType: ${payload.eventType}`,
          );
      }
      return true;
    } catch (error) {
      logger.error(
        { err: error, bookingTransactionId: payload.bookingTransactionId },
        `Error processing BookingPaymentCallbackHandler for bookingTransactionId: ${payload.bookingTransactionId}`,
      );
      return false;
    }
  }
}
