import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';

export default class IobWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public response: Record<string, unknown>;

  @column()
  public decryptedResponse: Record<string, unknown>;

  @column()
  public customerId?: number;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;

  @column()
  public remark: string;
}
