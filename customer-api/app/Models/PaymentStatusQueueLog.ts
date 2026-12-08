import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentStatusQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_payment_status_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public transactionId: number;

  @column()
  public paymentGateway: PaymentGatewayEnum;

  @column()
  public status: PaymentTransactionStatusEnum;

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
