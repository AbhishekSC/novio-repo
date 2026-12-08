import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CleverTapWebhookEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { ClevertapWebhookPayloadType } from 'App/Queues/CleverTapWebhookQueue';

export default class CleverTapWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_clevertap_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public payload: ClevertapWebhookPayloadType;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public params: any;

  @column()
  public eventName: CleverTapWebhookEventEnum;

  @column()
  public customerCode: string;

  @column()
  public remark: string;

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
  public errorDetails: string;
}
