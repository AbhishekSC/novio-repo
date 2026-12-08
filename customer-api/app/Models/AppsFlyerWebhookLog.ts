import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_apps_flyer_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public lenderId: LenderEnum;

  @column()
  public payload: Record<string, string>;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public retryCount: number;

  @column()
  public remark: string;

  @column()
  public errorDetails: string;
}
