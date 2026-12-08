import { column } from '@ioc:Adonis/Lucid/Orm';
import { BureauReportDataType } from 'Contracts/types/Bureau';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class BureauReportQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_bureau_report_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public report: BureauReportDataType | null;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: string | null;

  @column()
  public retryCount: number;

  @column()
  public remark: string;

  @column()
  public isRefresh: boolean;
}
