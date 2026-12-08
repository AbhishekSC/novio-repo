import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';

// Ported from customer-api's app/Models/OnArrivalNotificationLog.ts
export enum OnArrivalNotificationProcessingStatusEnum {
  RECEIVED = 'RECEIVED',
  PROCESSING = 'PROCESSING',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
  PERMANENTLY_FAILED = 'PERMANENTLY_FAILED',
}

export default class OnArrivalNotificationLog extends BaseModel {
  public static readonly table = 'tbl_on_arrival_notification_logs';

  @column({ isPrimary: true })
  declare public id: number;

  @column()
  declare public customerId: number | null;

  @column()
  declare public bookingTransactionId: number | null;

  @column()
  // Accepts unknown notification types too — not restricted to NotificationTypeEnum
  declare public notificationType: string | null;

  @column()
  declare public notificationId: string | null;

  @column()
  declare public payload: Record<string, any> | null;

  @column()
  declare public processed: boolean;

  @column.dateTime()
  declare public processedAt: DateTime | null;

  @column()
  declare public processingStatus: OnArrivalNotificationProcessingStatusEnum | null;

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
