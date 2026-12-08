import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class IobVkycWebhookToken extends BaseNumberIdModel {
  public static table = 'tbl_iob_vkyc_webhook_tokens';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public token: string;

  @column.dateTime()
  public expiresAt: DateTime;
}
