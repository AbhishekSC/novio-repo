import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BureauReportDataType } from 'Contracts/types/Bureau';

export default class BureauReportUpdateQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_bureau_report_update_queue_logs';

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
}
