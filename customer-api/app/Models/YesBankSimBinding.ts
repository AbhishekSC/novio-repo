import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class YesBankSimBinding extends BaseNumberIdModel {
  public static table = 'tbl_yes_bank_sim_bindings';

  @column()
  public customerId: number;

  @column()
  public mobile: number;

  @column()
  public deviceId: string;
}
