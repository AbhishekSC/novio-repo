import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class ReferEarnCoinsProcessQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_refer_earn_coins_process_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public referralEarnTransactionId: number;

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
  public params: Record<string, unknown> | null;

  @column()
  public remarks: string | null;

  @column()
  public awaitingRewardServiceAck: boolean;
}
