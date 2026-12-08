import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';

// Ported from customer-api's app/Models/OnArrivalOutboundWebhookLog.ts —
// durable log for the outbound payment/refund notification TO OnArrival's
// own API, now that the retry loop (onarrival_outbound_webhook_handler.ts)
// needs somewhere to persist attempt state between retries.
export enum OnArrivalOutboundWebhookTypeEnum {
  PAYMENT = 'PAYMENT',
  REFUND = 'REFUND',
}

export enum OnArrivalOutboundWebhookStatusEnum {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  PERMANENTLY_FAILED = 'PERMANENTLY_FAILED',
}

export default class OnArrivalOutboundWebhookLog extends BaseModel {
  public static readonly table = 'tbl_on_arrival_outbound_webhook_logs';

  @column({ isPrimary: true })
  declare public id: number;

  @column()
  declare public customerId: number;

  @column()
  declare public webhookType: OnArrivalOutboundWebhookTypeEnum;

  @column()
  declare public status: OnArrivalOutboundWebhookStatusEnum;

  @column()
  declare public bookingTransactionId: number;

  @column()
  declare public refundSubTransactionId: number | null;

  @column()
  declare public request: Record<string, any>;

  @column()
  declare public response: Record<string, any> | null;

  @column()
  declare public statusCode: number | null;

  @column()
  declare public responseTime: number | null;

  @column()
  declare public retryCount: number;

  @column()
  declare public errorDetails: string | null;

  @column.dateTime()
  declare public lastAttemptAt: DateTime | null;

  @column.dateTime()
  declare public completedAt: DateTime | null;

  @column.dateTime({ autoCreate: true })
  declare public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare public updatedAt: DateTime;
}
