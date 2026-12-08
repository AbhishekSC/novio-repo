import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SbmUserRetentionRetryQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_sbm_user_retention_retry_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public batchUpdateRowId: number;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;
}
