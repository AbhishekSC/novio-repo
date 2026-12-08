import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Utils from 'App/Utils/Utils';

export default class CustomerSpendVoucherRow extends BaseNumberIdModel {
  public static table = 'tbl_customer_spend_voucher_rows';

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public logId: number;

  @column()
  public customerCode: string;

  @column()
  public isQualified: string;

  @column()
  public voucherId: string;

  @column()
  public benefitCode: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public errorDetails: string;
}
