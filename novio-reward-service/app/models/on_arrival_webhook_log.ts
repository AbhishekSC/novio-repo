import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';

// Ported from customer-api's app/Models/OnArrivalWebhookLog.ts
export enum OnArrivalWebhookEventTypeEnum {
  USER_LOADED_FLIGHT = 'USER_LOADED_FLIGHT',
  FLIGHT_SEARCHED = 'FLIGHT_SEARCHED',
  FLIGHT_SELECTED = 'FLIGHT_SELECTED',
  FLIGHT_CONFIRMED = 'FLIGHT_CONFIRMED',
  FLIGHT_BOOKING_INITIATED = 'FLIGHT_BOOKING_INITIATED',
  FLIGHT_BOOKING_SUCCESS = 'FLIGHT_BOOKING_SUCCESS',
  FLIGHT_BOOKING_FAILED = 'FLIGHT_BOOKING_FAILED',
  FLIGHT_BOOKING_CANCELLED = 'FLIGHT_BOOKING_CANCELLED',
  FLIGHT_PAYMENT_INITIATED = 'FLIGHT_PAYMENT_INITIATED',
  FLIGHT_PAYMENT_COMPLETED = 'FLIGHT_PAYMENT_COMPLETED',
  FLIGHT_PAYMENT_FAILED = 'FLIGHT_PAYMENT_FAILED',
  FLIGHT_PAYMENT_CANCELLED = 'FLIGHT_PAYMENT_CANCELLED',
  FLIGHT_REFUND_INITIATED = 'FLIGHT_REFUND_INITIATED',
  FLIGHT_REFUND_SUCCESS = 'FLIGHT_REFUND_SUCCESS',
  FLIGHT_REFUND_FAILED = 'FLIGHT_REFUND_FAILED',
  FLIGHT_RESCHEDULE_REQUESTED = 'FLIGHT_RESCHEDULE_REQUESTED',
  FLIGHT_RESCHEDULED = 'FLIGHT_RESCHEDULED',
}

export enum OnArrivalWebhookProcessingStatusEnum {
  RECEIVED = 'RECEIVED',
  PROCESSING = 'PROCESSING',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
  PERMANENTLY_FAILED = 'PERMANENTLY_FAILED',
}

export default class OnArrivalWebhookLog extends BaseModel {
  public static readonly table = 'tbl_on_arrival_webhook_logs';

  @column({ isPrimary: true })
  declare public id: number;

  @column()
  declare public customerId: number | null;

  @column()
  declare public bookingTransactionId: number | null;

  @column()
  declare public onArrivalOrderId: string | null;

  @column()
  // Accepts unknown event types too — not restricted to OnArrivalWebhookEventTypeEnum
  declare public eventType: string | null;

  @column()
  declare public payload: Record<string, any> | null;

  @column()
  declare public processed: boolean;

  @column.dateTime()
  declare public processedAt: DateTime | null;

  @column()
  declare public processingStatus: OnArrivalWebhookProcessingStatusEnum | null;

  @column()
  declare public error: boolean;

  @column.dateTime()
  declare public errorAt: DateTime | null;

  @column()
  declare public errorDetails: string | null;

  @column()
  declare public retryCount: number;

  @column.dateTime({ autoCreate: true })
  declare public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare public updatedAt: DateTime;
}
