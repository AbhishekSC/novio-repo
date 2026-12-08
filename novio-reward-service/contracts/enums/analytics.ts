// Ported from customer-api's app/Libraries/CleverTap/contract/enums/index.ts and
// app/Libraries/MixPanel/contract/enums/index.ts — ONLY the OnArrival-relevant
// subset (plus TICKET_GENERATED, used by the notification handler). The full
// enums there also cover UPI/DCB/SBM/referral events this service has no
// business dispatching — deliberately not duplicated.
export enum CleverTapEventEnum {
  ON_ARRIVAL_USER_LOADED_FLIGHT = 'on_arrival_user_loaded_flight',
  ON_ARRIVAL_FLIGHT_SEARCHED = 'on_arrival_flight_searched',
  ON_ARRIVAL_FLIGHT_SELECTED = 'on_arrival_flight_selected',
  ON_ARRIVAL_FLIGHT_BOOKING_INITIATED = 'on_arrival_flight_booking_initiated',
  ON_ARRIVAL_FLIGHT_PAYMENT_INITIATED = 'on_arrival_flight_payment_initiated',
  ON_ARRIVAL_FLIGHT_PAYMENT_COMPLETED = 'on_arrival_flight_payment_completed',
  ON_ARRIVAL_FLIGHT_PAYMENT_FAILED = 'on_arrival_flight_payment_failed',
  ON_ARRIVAL_FLIGHT_PAYMENT_CANCELLED = 'on_arrival_flight_payment_cancelled',
  ON_ARRIVAL_FLIGHT_CONFIRMED = 'on_arrival_flight_confirmed',
  ON_ARRIVAL_FLIGHT_BOOKING_SUCCESS = 'on_arrival_flight_booking_success',
  ON_ARRIVAL_FLIGHT_BOOKING_FAILED = 'on_arrival_flight_booking_failed',
  ON_ARRIVAL_FLIGHT_BOOKING_CANCELLED = 'on_arrival_flight_booking_cancelled',
  ON_ARRIVAL_FLIGHT_RESCHEDULE_REQUESTED = 'on_arrival_flight_reschedule_requested',
  ON_ARRIVAL_FLIGHT_RESCHEDULED = 'on_arrival_flight_rescheduled',
  ON_ARRIVAL_FLIGHT_REFUND_INITIATED = 'on_arrival_flight_refund_initiated',
  ON_ARRIVAL_FLIGHT_REFUND_SUCCESS = 'on_arrival_flight_refund_success',
  ON_ARRIVAL_FLIGHT_REFUND_FAILED = 'on_arrival_flight_refund_failed',
  ON_ARRIVAL_TICKET_GENERATED = 'on_arrival_ticket_generated',
}

export enum MixPanelEventsEnum {
  ON_ARRIVAL_USER_LOADED_FLIGHT = 'on_arrival_user_loaded_flight',
  ON_ARRIVAL_FLIGHT_SEARCHED = 'on_arrival_flight_searched',
  ON_ARRIVAL_FLIGHT_SELECTED = 'on_arrival_flight_selected',
  ON_ARRIVAL_FLIGHT_BOOKING_INITIATED = 'on_arrival_flight_booking_initiated',
  ON_ARRIVAL_FLIGHT_PAYMENT_INITIATED = 'on_arrival_flight_payment_initiated',
  ON_ARRIVAL_FLIGHT_PAYMENT_COMPLETED = 'on_arrival_flight_payment_completed',
  ON_ARRIVAL_FLIGHT_PAYMENT_FAILED = 'on_arrival_flight_payment_failed',
  ON_ARRIVAL_FLIGHT_PAYMENT_CANCELLED = 'on_arrival_flight_payment_cancelled',
  ON_ARRIVAL_FLIGHT_CONFIRMED = 'on_arrival_flight_confirmed',
  ON_ARRIVAL_FLIGHT_BOOKING_SUCCESS = 'on_arrival_flight_booking_success',
  ON_ARRIVAL_FLIGHT_BOOKING_FAILED = 'on_arrival_flight_booking_failed',
  ON_ARRIVAL_FLIGHT_BOOKING_CANCELLED = 'on_arrival_flight_booking_cancelled',
  ON_ARRIVAL_FLIGHT_RESCHEDULE_REQUESTED = 'on_arrival_flight_reschedule_requested',
  ON_ARRIVAL_FLIGHT_RESCHEDULED = 'on_arrival_flight_rescheduled',
  ON_ARRIVAL_FLIGHT_REFUND_INITIATED = 'on_arrival_flight_refund_initiated',
  ON_ARRIVAL_FLIGHT_REFUND_SUCCESS = 'on_arrival_flight_refund_success',
  ON_ARRIVAL_FLIGHT_REFUND_FAILED = 'on_arrival_flight_refund_failed',
  ON_ARRIVAL_TICKET_GENERATED = 'on_arrival_ticket_generated',
}

export enum CleverTapTypeEnum {
  EVENT = 'event',
  PROFILE = 'profile',
}

export enum CleverTapApiResponseStatusEnum {
  SUCCESS = 'success',
  PARTIAL = 'partial',
  FAIL = 'fail',
}
