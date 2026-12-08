import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RazorpayPaymentStatusEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayPayment extends BaseNumberIdModel {
  public static table = 'tbl_iob_razorpay_payments';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public iobRazorpayOrderId: number;

  @column()
  public paymentId: string;

  @column()
  public amount: number; // In paise

  @column()
  public status: RazorpayPaymentStatusEnum;

  @column()
  public isSignatureVerified: boolean;

  @column()
  public meta: Record<string, unknown>;
}
