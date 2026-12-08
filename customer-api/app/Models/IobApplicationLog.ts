import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class IobApplicationLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_application_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public customerId: number;

  @column()
  public iobCustomerDetailId: number;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: string | null;
}
