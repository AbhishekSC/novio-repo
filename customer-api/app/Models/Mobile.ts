import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import SbmCustomerDetail from './SbmCustomerDetail';

export default class Mobile extends BaseNumberIdModel {
  public static table = 'tbl_mobiles';

  @column()
  public mobile: number;

  @column()
  public meta: Record<string, unknown>;

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @belongsTo(() => SbmCustomerDetail, {
    localKey: 'customerId',
    foreignKey: 'customerId',
  })
  public sbmCustomerDetail: BelongsTo<typeof SbmCustomerDetail>;
}
