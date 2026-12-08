import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';

export default class IobVkycWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_vkyc_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public customerId: number;

  @column()
  public iobCustomerDetailId: number;

  @column()
  public encryptedWebhookPayload: Record<string, unknown>;

  @column()
  public decryptedData: Record<string, unknown>;

  @column()
  public error: boolean;

  @column()
  public processed: boolean;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;

  @column()
  public processedAt: DateTime;
}
