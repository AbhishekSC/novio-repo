import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayWebhookLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_razorpay_webhook_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public iobCustomerDetailId: number | null;

  @column()
  public customerId: number | null;

  @column()
  public razorpayEventId: string | null; // Event type (payment.captured, etc.)

  @column()
  public iobRazorpayOrderId: number | null;

  @column()
  public iobRazorpayPaymentId: number | null;

  @column()
  public webhookBody: string;

  @column()
  public processed: boolean;

  @column()
  public error: boolean;

  @column.dateTime()
  public processedAt: DateTime | null;

  @column()
  public errorDetails: string | null;

  @column()
  public remark: string | null;

  @column()
  public retryCount: number;

  @column()
  public source: RazorpayMidSourceEnum;
}
