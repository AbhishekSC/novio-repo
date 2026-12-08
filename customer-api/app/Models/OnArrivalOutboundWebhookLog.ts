import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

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

export default class OnArrivalOutboundWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_on_arrival_outbound_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public webhookType: OnArrivalOutboundWebhookTypeEnum;

  @column()
  public status: OnArrivalOutboundWebhookStatusEnum;

  @column()
  public bookingTransactionId: number;

  @column()
  public refundSubTransactionId?: number;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: Record<string, any>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response?: Record<string, any>;

  @column()
  public statusCode?: number;

  @column()
  public responseTime?: number;

  @column()
  public retryCount: number;

  @column()
  public errorDetails?: string;

  @column.dateTime()
  public lastAttemptAt?: DateTime;

  @column.dateTime()
  public completedAt?: DateTime;
}
