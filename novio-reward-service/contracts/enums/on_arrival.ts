export enum BookingTransactionStatusEnum {
  INITIATED = 'INITIATED',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS', // Payment successful, awaiting booking confirmation
  SUCCESS = 'SUCCESS', // Booking confirmed by OnArrival
  FAILED = 'FAILED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUNDED = 'REFUNDED',
  CANCELLED = 'CANCELLED',
  IN_PROGRESS = 'IN_PROGRESS',
}

export enum BookingStatusEnum {
  PENDING = 'PENDING',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export enum CoinsEarnedStatusEnum {
  PENDING = 'PENDING',
  AWAITING_REWARD_SERVICE_ACK = 'AWAITING_REWARD_SERVICE_ACK',
  CREDITED = 'CREDITED',
  INELIGIBLE = 'INELIGIBLE',
}

export enum PaymentCancellationTypeEnum {
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
}

export enum PaymentGatewayEnum {
  AIRPAY = 'AIRPAY',
  PAYU = 'PAYU',
}

export enum RefundTypeEnum {
  FULL = 'FULL',
  PARTIAL = 'PARTIAL',
}

export enum RefundResultStatusEnum {
  REFUND_SUCCESSFUL = 'REFUND_SUCCESSFUL',
  REFUND_FAILED = 'REFUND_FAILED',
  REFUND_INITIATED = 'REFUND_INITIATED',
}

// Ported from customer-api's app/Models/PaymentRefundRequestLog.ts — the
// gateway-execution status of a queued cash refund (stays customer-api-owned
// end to end; reward-service only reads this enum's values back when a
// PaymentRefundRequestLogId's status is reflected into a booking's refundDetails).
export enum PaymentRefundStatusEnum {
  PENDING = 'PENDING',
  REFUND_REQUESTED = 'REFUND_REQUESTED',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  WEBHOOK_TIMEOUT = 'WEBHOOK_TIMEOUT',
}

// Ported from customer-api's contracts/enums/OnArrival.ts, kept identical —
// these drive BookingsPaymentService's campaign-validation/CAMPAIGN_CONSTANTS
// logic verbatim during the OnArrival migration.
export enum CampaignCoinScenarioEnum {
  COINS = 'COINS',
  NO_COINS = 'NO_COINS',
}

export enum CampaignUserTypeEnum {
  FIRST_TIME = 'FIRST_TIME',
  RETURNING = 'RETURNING',
}

export enum CampaignDiscountTypeEnum {
  PERCENTAGE_DISCOUNT = 'PERCENTAGE_DISCOUNT',
  FLAT_DISCOUNT = 'FLAT_DISCOUNT',
  COINS_DISCOUNT = 'COINS_DISCOUNT',
}

export enum CampaignDiscountKeyEnum {
  INSTANT = 'INSTANT',
  WELCOME = 'WELCOME',
  NOVIO_COINS = 'NOVIO_COINS',
}

export enum CampaignOfferTypeEnum {
  FIRST_TIME = 'FIRST_TIME',
  REGULAR = 'REGULAR',
  STANDARD = 'STANDARD',
}

export enum CampaignEarnTypeEnum {
  COINS = 'COINS',
}

export enum CampaignBurnTypeEnum {
  COINS = 'COINS',
  PERCENTAGE_DISCOUNT = 'PERCENTAGE_DISCOUNT',
}

export enum ApplicableEntityEnum {
  FLIGHT = 'FLIGHT',
}

export enum OnArrivalPaymentStatusEnum {
  PAYMENT_INITIATED = 'PAYMENT_INITIATED',
  PAYMENT_SUCCESSFUL = 'PAYMENT_SUCCESSFUL',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
  REFUND_FAILED = 'REFUND_FAILED',
}

export enum BookingTimelineEventTypeEnum {
  TRANSACTION_INITIATED = 'TRANSACTION_INITIATED',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
  BOOKING_CONFIRMED = 'BOOKING_CONFIRMED',
  BOOKING_CANCELLED = 'BOOKING_CANCELLED',
  BOOKING_RESCHEDULED = 'BOOKING_RESCHEDULED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_COMPLETED = 'REFUND_COMPLETED',
  PARTIAL_REFUND_INITIATED = 'PARTIAL_REFUND_INITIATED',
  PARTIAL_REFUND_COMPLETED = 'PARTIAL_REFUND_COMPLETED',
  COINS_CREDITED = 'COINS_CREDITED',
  COINS_MARKED_INELIGIBLE = 'COINS_MARKED_INELIGIBLE',
  STATUS_UPDATED = 'STATUS_UPDATED',
}

export enum BookingTimelineEventSourceEnum {
  PAYMENT_CALLBACK = 'PAYMENT_CALLBACK',
  WEBHOOK = 'WEBHOOK',
  REFUND = 'REFUND',
  CRON = 'CRON',
  MANUAL = 'MANUAL',
}

// Ported from customer-api's contracts/enums/OnArrival.ts — drives the
// inbound notification handler (ticket/invoice/cancellation notices).
export enum NotificationTypeEnum {
  AWAITING_PNR = 'AWAITING_PNR',
  TICKET_GENERATED = 'TICKET_GENERATED',
  INVOICE_GENERATED = 'INVOICE_GENERATED',
  CANCELLED_REFUNDABLE = 'CANCELLED_REFUNDABLE',
  CANCELLED_NON_REFUNDABLE = 'CANCELLED_NON_REFUNDABLE',
  BOOKING_FAILED = 'BOOKING_FAILED',
}

export enum TripTypeEnum {
  ONE_WAY = 'ONE_WAY',
  ROUND_TRIP = 'ROUND_TRIP',
}
