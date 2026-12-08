import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { YesBankCreditCardStepEnum } from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';

export default class YesBankCustomerActionLogs extends BaseNumberIdModel {
  public static table = 'tbl_yes_customer_action_logs';

  @column()
  public customerId: number;

  @column()
  public step: YesBankCreditCardStepEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public meta: any;
}
