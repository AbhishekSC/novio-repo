import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class ReferEarnPayoutProcessQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_refer_earn_payout_process_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public referralRewardTransactionId: number | null;

  @column()
  public referEarnRowId: number;

  @column()
  public processed: boolean;

  @column.dateTime()
  public processedAt: DateTime | null;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: string | null;

  @column()
  public retryCount: number;

  @column()
  public remark: string | null;
}
