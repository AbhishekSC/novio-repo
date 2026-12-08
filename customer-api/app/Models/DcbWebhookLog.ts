import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DcbSpenseDecryptedDataType, DcbSpenseWebhookBodyType } from 'Contracts/types/DcbSpense';

export default class DcbWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_dcb_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public response: DcbSpenseWebhookBodyType | Record<string, unknown>;

  @column()
  public decryptedResponse: DcbSpenseDecryptedDataType | Record<string, unknown>;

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
