import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { AirpayTransactionCallbackApiResponseType } from 'Contracts/types/Airpay';
import { DateTime } from 'luxon';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_payment_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public paymentGateway: PaymentGatewayEnum;

  @column()
  public response: AirpayTransactionCallbackApiResponseType | Record<string, unknown>;

  @column()
  public orderId: string;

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
