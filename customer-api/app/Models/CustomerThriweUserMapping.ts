import { column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';

export default class CustomerThriweUserMapping extends BaseNumberIdModel {
  public static table = 'tbl_customer_thriwe_user_mappings';

  @column()
  public customerId: number;

  @column()
  public userId: string;
}
