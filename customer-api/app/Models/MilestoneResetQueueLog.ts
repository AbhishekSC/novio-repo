import BaseNumberIdModel from './BaseNumberIdModel';
import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

export default class MilestoneResetQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_milestone_reset_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;
}
