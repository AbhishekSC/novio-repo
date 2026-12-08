import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class BureauReportPdfGenerateQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_bureau_report_pdf_generate_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public payload: { mobile: number; fullName: string; pan?: string };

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
}
