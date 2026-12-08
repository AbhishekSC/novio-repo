import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  RazorpayMidSourceEnum,
  RazorpayOrderRefundStatusEnum,
  RazorpayOrderStatusEnum,
} from 'Contracts/enums/Razorpay';

export default class IobRazorpayOrder extends BaseNumberIdModel {
  public static table = 'tbl_iob_razorpay_orders';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public customerId: number;

  @column()
  public iobCustomerDetailId: number;

  @column()
  public orderId: string; // Razorpay order_xxx

  @column()
  public orderAmount: number; // In paise

  @column()
  public orderCurrency: string;

  @column()
  public orderReceipt: string;

  @column()
  public orderStatus: RazorpayOrderStatusEnum;

  @column()
  public refundStatus: RazorpayOrderRefundStatusEnum | null;

  @column()
  public source: RazorpayMidSourceEnum;
}
