import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';

export enum IdempotencyRequestTypeEnum {
  REFUND = 'REFUND',
  SPEND_VOUCHER_CLAIM = 'SPEND_VOUCHER_CLAIM',
}

export enum IdempotencyProcessingStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  SUCCEEDED = 'SUCCEEDED',
  FAILED_RETRYABLE = 'FAILED_RETRYABLE',
  FAILED_PERMANENT = 'FAILED_PERMANENT',
}

// Faithful port of customer-api's app/Models/IdempotencyKey.ts, for the
// OnArrival booking-refund migration.
export default class IdempotencyKey extends BaseModel {
  public static readonly table = 'tbl_idempotency_keys';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare idempotencyKey: string;

  @column()
  declare requestType: IdempotencyRequestTypeEnum;

  @column()
  declare processingStatus: IdempotencyProcessingStatusEnum | null;

  @column()
  declare referenceId: string;

  @column()
  declare responseData: Record<string, any> | null;

  @column()
  declare responseStatusCode: number | null;

  @column.dateTime()
  declare expiresAt: DateTime;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
