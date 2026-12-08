import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

import BaseNumberIdModel from './BaseNumberIdModel';
import YesBankCustomerDetail from './YesBankCustomerDetail';

export default class YesBankCustomerToken extends BaseNumberIdModel {
  public static table = 'tbl_yes_bank_customer_tokens';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public yesBankCustomerDetailId: number;

  @belongsTo(() => YesBankCustomerDetail)
  public yesBankCustomerDetail: BelongsTo<typeof YesBankCustomerDetail>;

  @column()
  public type: string;

  @column()
  public token: string;

  @column()
  public expiresAt: DateTime;
}
