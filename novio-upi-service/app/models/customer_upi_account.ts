import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.ts';
import { CustomerUpiAccountTypeEnum } from '#contracts/enums/upi';

export default class CustomerUpiAccount extends BaseEnhancedModel {
  public static readonly table = 'tbl_customer_upi_accounts';

  @column()
  declare novioCode: string;

  @column()
  declare vpa: string;

  @column()
  declare accountType: string;

  @column()
  declare type: CustomerUpiAccountTypeEnum;

  @column()
  declare isPrimary: boolean;

  @column()
  declare isNovioCard: boolean;
}
