import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.ts';
import { DateTime } from 'luxon';
import { type UpiWebhookPayloadType, type UpiWebhookEncryptedPayloadType } from '#types/upi';
import { UpiUrlTypeEnum } from '#contracts/enums/upi';

export default class UpiWebhookLog extends BaseEnhancedModel {
  public static readonly table = 'tbl_upi_webhook_logs';

  @column()
  declare transactionId: string;

  @column()
  declare urlType: UpiUrlTypeEnum;

  @column()
  declare responseEncrypted: UpiWebhookEncryptedPayloadType;

  @column()
  declare processed: boolean;

  @column()
  declare processedAt: DateTime;

  @column()
  declare error: boolean;

  @column()
  declare errorAt: DateTime;

  @column()
  declare errorDetails: string;

  @column()
  declare isTransactionProcessed: boolean;

  @column()
  declare retryCount: number;

  @column()
  declare response: UpiWebhookPayloadType;
}
