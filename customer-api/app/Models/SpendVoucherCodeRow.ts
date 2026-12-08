import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Utils from 'App/Utils/Utils';

export default class SpendVoucherCodeRow extends BaseNumberIdModel {
  public static table = 'tbl_spend_voucher_code_rows';

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public logId: number;

  @column()
  public voucherId: string;

  @column()
  public voucherCode: string;

  @column()
  public vendorName: string;

  @column()
  public expiryDate: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public errorDetails: string;
}
