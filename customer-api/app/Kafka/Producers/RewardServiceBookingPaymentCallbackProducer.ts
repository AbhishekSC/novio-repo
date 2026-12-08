import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';

export enum BookingPaymentCallbackEventTypeEnum {
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  PAYMENT_FAILURE = 'PAYMENT_FAILURE',
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
  // A delayed/duplicate gateway webhook reported Success after the booking
  // was already marked FAILED/CANCELLED — the real cash refund (Payment
  // domain) is already initiated by the time this fires; this just routes
  // the booking-side refund-initiated bookkeeping across the service
  // boundary instead of a local BookingTransaction lookup that finds
  // nothing for a post-migration booking.
  PAYMENT_REFUND_INITIATED = 'PAYMENT_REFUND_INITIATED',
  // Payment gateway confirmed a customer/OnArrival-initiated refund (matched
  // via FIFO against PaymentRefundRequestLog) actually landed.
  REFUND_COMPLETED = 'REFUND_COMPLETED',
  // Payment gateway refunded money with no matching PaymentRefundRequestLog —
  // an automatic/gateway-side refund customer-api never requested.
  AUTO_REFUND_SUCCESS = 'AUTO_REFUND_SUCCESS',
}

export type RewardServiceBookingPaymentCallbackPayloadType = {
  bookingTransactionId: number;
  eventType: BookingPaymentCallbackEventTypeEnum;
  failureReason?: string;
  // Gateway-confirmed RRN, carried over instead of writing it to the local
  // (orphaned, for post-migration bookings) BookingTransaction row.
  rrn?: string;
  // REFUND_COMPLETED only — identifies which refundDetail entry to complete.
  refundReference?: string;
  // AUTO_REFUND_SUCCESS only — which gateway triggered it, the idempotency
  // key derived from that gateway's own transaction id (computed here since
  // only customer-api still reads PaymentTransaction.meta), and a
  // human-readable reason for the refundDetail entry.
  triggeredBy?: 'AIRPAY' | 'PAYU';
  internalRefundLogId?: string;
  refundReason?: string;
};

// Published only via KafkaOutboxService.tryPublish — replaces the direct
// same-process PaymentCallbackService.handlePaymentSuccess/Failure/Timeout
// calls AirpayService/PayuService used to make, now that BookingTransaction
// lives in reward-service instead of locally.
class RewardServiceBookingPaymentCallbackProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.BOOKING_PAYMENT_CALLBACK];
  }

  public async publishOrThrow(payload: RewardServiceBookingPaymentCallbackPayloadType): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.BOOKING_PAYMENT_CALLBACK, payload);
  }
}

export default new RewardServiceBookingPaymentCallbackProducer();
