import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import { SpenseDecryptedDataType, SpenseWebhookBodyType } from 'Contracts/types/Spense';

export default class SpenseWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_spense_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public response: SpenseWebhookBodyType | Record<string, unknown>;

  @column()
  public decryptedResponse: SpenseDecryptedDataType | Record<string, unknown>;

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
