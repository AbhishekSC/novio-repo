import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';

export default class SbmCustomerWelcomeOffer extends BaseNumberIdModel {
  public static table = 'tbl_sbm_customer_welcome_offers';

  @column()
  public customerId: number;

  @column()
  public promoCode: string;

  @column()
  public isAssigned: boolean;

  @column()
  public offer: WelcomeOfferOptionsEnum;

  @column()
  public offerSelectedDate: DateTime;

  @belongsTo(() => Customer, { foreignKey: 'customerId', localKey: 'id' })
  public customer: BelongsTo<typeof Customer>;
}
