import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RemarkType } from 'App/Queues/SingularQueue';

export default class SingularQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_singular_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public step: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public params: any;

  @column()
  public sent: boolean;

  @column()
  public sentAt: DateTime;

  @column()
  public remark: RemarkType;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;
}
