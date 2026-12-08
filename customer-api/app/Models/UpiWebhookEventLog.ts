import { column, beforeCreate } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseStringIdModel from './BaseStringIdModel';
import Utils from 'App/Utils/Utils';

export default class UpiWebhookEventLog extends BaseStringIdModel {
  public static table = 'tbl_upi_webhook_event_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public get disableIdGeneration(): boolean {
    return false;
  }

  @column({ isPrimary: true })
  public id: string;

  @column()
  public customerId: number;

  @column()
  public upiTransactionId: string;

  @column()
  public payload: Record<string, unknown>;

  @column()
  public processed: boolean;

  @column.dateTime()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime;

  @column()
  public errorDetails: Record<string, unknown>;

  @column()
  public remarks: string;

  @beforeCreate()
  public static async generateId(model: UpiWebhookEventLog): Promise<void> {
    if (model.disableIdGeneration) {
      return;
    }
    model.id = model.id !== undefined ? model.id : Utils.uniqueString(20);
  }
}
