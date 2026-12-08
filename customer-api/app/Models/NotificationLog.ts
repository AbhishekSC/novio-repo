import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class NotificationLog extends BaseNumberIdModel {
  public static table = 'tbl_notification_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public template: string;

  @column()
  public customerId: number;

  @column()
  public token: string;

  @column()
  public deviceId: string;

  @column()
  public title: string;

  @column()
  public body: string;

  @column()
  public imageUrl: string;

  @column()
  public data: Record<string, unknown>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public params: any;

  @column()
  public sent: boolean;

  @column()
  public sentAt: DateTime;

  @column()
  public responseRaw: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;
}
