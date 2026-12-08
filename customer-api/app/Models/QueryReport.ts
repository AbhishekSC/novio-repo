import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseStringIdModel from './BaseStringIdModel';

export default class QueryReport extends BaseStringIdModel {
  public static table = 'tbl_query_reports';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public cron: string;

  @column()
  public query: string;

  @column({
    prepare: (value: string[]) => value.join(','),
    consume: (value: string) => value.split(','),
  })
  public recipients: string[];

  @column()
  public subject: string;

  @column()
  public text: string;

  @column()
  public isActive: boolean;

  @column()
  public password: string | null;

  @column.dateTime()
  public startDate: DateTime;

  @column.dateTime()
  public endDate: DateTime;
}
