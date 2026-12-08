import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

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

export default class OnArrivalWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_on_arrival_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public eventType: string; // Use OnArrivalWebhookEventTypeEnum for known types, accepts unknown events too

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public payload: Record<string, any>;

  @column()
  public processed: boolean;

  @column.dateTime()
  public processedAt: DateTime;

  @column()
  public processingStatus: OnArrivalWebhookProcessingStatusEnum;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;

  @column()
  public onArrivalOrderId: string;

  @column()
  public customerId: number;

  @column()
  public bookingTransactionId: number;
}
