import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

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

export default class IdempotencyKey extends BaseNumberIdModel {
  public static table = 'tbl_idempotency_keys';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public idempotencyKey: string;

  @column()
  public requestType: IdempotencyRequestTypeEnum;

  @column()
  public processingStatus: IdempotencyProcessingStatusEnum;

  @column()
  public referenceId: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public responseData: Record<string, any>;

  @column()
  public responseStatusCode: number;

  @column.dateTime()
  public expiresAt: DateTime;
}
