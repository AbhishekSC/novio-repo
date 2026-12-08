import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { EquenceSimBindingCallbackApiResponseType } from 'Contracts/types/Equence';

export default class EquenceWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_equence_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public response: EquenceSimBindingCallbackApiResponseType;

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
