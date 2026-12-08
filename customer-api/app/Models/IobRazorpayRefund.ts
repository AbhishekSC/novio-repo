import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RazorpayRefundStatusEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayRefund extends BaseNumberIdModel {
  public static table = 'tbl_iob_razorpay_refunds';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public iobRazorpayPaymentId: number;

  @column()
  public iobRazorpayOrderId: number;

  @column()
  public refundId: string; // Razorpay refund_xxx

  @column()
  public amount: number;

  @column()
  public status: RazorpayRefundStatusEnum;

  @column()
  public reason: string;

  @column()
  public retryCount: number;

  @column()
  public meta: Record<string, unknown>;
}
