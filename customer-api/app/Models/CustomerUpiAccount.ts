import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import Customer from './Customer';
import { CustomerUpiAccountTypeEnum } from 'Contracts/enums/OliveUpi';
import BaseStringIdModel from './BaseStringIdModel';
import Utils from '../Utils/Utils';

export default class CustomerUpiAccount extends BaseStringIdModel {
  public static table = 'tbl_customer_upi_accounts';

  public get disableIdGeneration(): boolean {
    return false;
  }

  public generateUniqueId(): string {
    return Utils.uniqueString();
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public vpa: string;

  @column()
  public accountType: string;

  @column()
  public type: CustomerUpiAccountTypeEnum;

  @column()
  public isPrimary: boolean;

  @column()
  public isNovioCard: boolean;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;
}
