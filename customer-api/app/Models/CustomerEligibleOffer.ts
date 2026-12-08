import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import SpecialOffer from './SpecialOffer';

export default class CustomerEligibleOffer extends BaseNumberIdModel {
  public static table = 'tbl_customer_eligible_offers';

  @column()
  public customerId: number;

  @column()
  public specialOfferId: string;

  @column()
  public isAvailed: boolean;

  @column()
  public offerStatus: string;

  @belongsTo(() => SpecialOffer)
  public specialOffer: BelongsTo<typeof SpecialOffer>;
}
