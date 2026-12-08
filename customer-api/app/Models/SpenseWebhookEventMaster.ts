import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SpenseWebhookEventMaster extends BaseNumberIdModel {
  public static table = 'tbl_spense_webhook_event_masters';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public name: string;
}
