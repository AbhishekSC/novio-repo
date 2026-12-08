import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { DealsCacheEventPayload } from 'App/Services/DealsService';

export default class MtuzoQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_mtuzo_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public params: DealsCacheEventPayload;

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
