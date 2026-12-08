import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RazorpayStepEnum } from 'App/Libraries/RazorPay/contracts';

export default class IobRazorpayRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_razorpay_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public customerId: number;

  @column()
  public iobCustomerDetailId: number;

  @column()
  public iobRazorpayOrderId: number | null;

  @column()
  public step: RazorpayStepEnum;

  @column()
  public request: Record<string, unknown>;

  @column()
  public response: Record<string, unknown>;

  @column()
  public requestRaw: string;

  @column()
  public responseRaw: string;

  @column()
  public errorDetails: string;

  @column()
  public responseTime: number;

  @column()
  public meta: Record<string, unknown>;
}
