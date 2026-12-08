import { DateTime } from 'luxon';
import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import { ResponseTypeEnum } from 'Contracts/enums/ReportType';
import { AdminReportEnum } from 'Contracts/enums/AdminReport';
import Admin from 'App/Models/Admin';

export default class AdminReportDownloadLog extends BaseNumberIdModel {
  public static table = 'tbl_admin_report_download_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column({ isPrimary: true })
  public id: number;

  @column()
  public adminId: number;

  @belongsTo(() => Admin, {
    localKey: 'id',
    foreignKey: 'adminId',
  })
  public adminProfile: BelongsTo<typeof Admin>;

  @column.dateTime({
    prepare: (value: DateTime | null) => value?.toUTC().toSQL() ?? null,
  })
  public from: DateTime;

  @column.dateTime({
    prepare: (value: DateTime | null) => value?.toUTC().toSQL() ?? null,
  })
  public to: DateTime;

  @column()
  public fileUrl: string;

  @column()
  public status: ResponseTypeEnum;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public type: AdminReportEnum;

  @column()
  public params: Record<string, unknown>;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;

  @column()
  public errorDetails: Record<string, unknown>;
}
