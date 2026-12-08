import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { OliveUpiWebhookLogTransactionTypeEnum } from 'Contracts/enums/OliveUpi';
import { OliveUpiWebhookEncryptedPayloadType, OliveUpiWebhookPayloadType } from 'Contracts/types/OliveUpi';

export default class OliveUpiWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_olive_upi_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId?: number;

  @column()
  public transactionType: OliveUpiWebhookLogTransactionTypeEnum;

  @column()
  public transactionId: string;

  @column()
  public response: OliveUpiWebhookPayloadType;

  @column()
  public url: string;

  @column()
  public responseEncrypted: OliveUpiWebhookEncryptedPayloadType;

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
  public isTransactionProcessed: boolean;

  @column()
  public retryCount: number;
}
