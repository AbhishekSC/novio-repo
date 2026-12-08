import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export enum OnArrivalNotificationProcessingStatusEnum {
  RECEIVED = 'RECEIVED',
  PROCESSING = 'PROCESSING',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
  PERMANENTLY_FAILED = 'PERMANENTLY_FAILED',
}

export default class OnArrivalNotificationLog extends BaseNumberIdModel {
  public static table = 'tbl_on_arrival_notification_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public notificationType: string; // Use NotificationTypeEnum for known types, accepts unknown notification types too

  @column()
  public notificationId: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public payload: Record<string, any>;

  @column()
  public processed: boolean;

  @column.dateTime()
  public processedAt: DateTime;

  @column()
  public processingStatus: OnArrivalNotificationProcessingStatusEnum;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;

  @column()
  public customerId: number;

  @column()
  public bookingTransactionId: number;
}
