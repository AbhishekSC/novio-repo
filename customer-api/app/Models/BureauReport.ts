import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BureauReportDataType } from 'Contracts/types/Bureau';
import { BureauSourceEnum } from 'Contracts/enums/Core';
import Customer from 'App/Models/Customer';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';

export type BureauReportMetaType = Partial<{
  crifReportId: string;
  crifRedirectUrl: string;
}>;

export default class BureauReport extends BaseNumberIdModel {
  public static table = 'tbl_bureau_reports';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public report: BureauReportDataType | null;

  @column()
  public createdFrom: BureauSourceEnum;

  @column()
  public type: BureauReportTypeEnum;

  @column()
  public isCrif: boolean;

  @column()
  public meta: BureauReportMetaType;

  @column()
  public consent: boolean;

  @column()
  public consentDate: DateTime;

  // We are storing fetchDate to keep in sync for every six Months
  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
    autoCreate: true,
  })
  public fetchDate: DateTime;

  // We are storing refreshDate to keep in sync for every Months
  @column.dateTime({
    serialize: (value: DateTime) => value.toFormat('dd-MM-yyyy'),
    autoCreate: true,
  })
  public refreshDate: DateTime;

  /*
    we will be updating updated_at every month or when updating via bureau update command
    created_at is never updated
  */
}
