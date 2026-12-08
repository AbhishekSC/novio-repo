import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { KaleyraSimBindingCallbackApiResponseType } from 'Contracts/types/Kaleyra';

export default class KaleyraWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_kaleyra_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public response: KaleyraSimBindingCallbackApiResponseType;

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
}
