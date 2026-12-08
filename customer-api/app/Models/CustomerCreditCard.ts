import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import { CustomerCreditCardMetaType } from 'Contracts/types/CustomerCreditCard';
import { LenderEnum } from 'Contracts/enums/Lender';
import Lender from 'App/Models/Lender';
import CreditCardVariant from 'App/Models/CreditCardVariant';
import CreditCardNetwork from 'App/Models/CreditCardNetwork';
import Customer from 'App/Models/Customer';

export default class CustomerCreditCard extends BaseNumberIdModel {
  public static table = 'tbl_customer_credit_cards';

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public lenderId: LenderEnum;

  @belongsTo(() => Lender)
  public lender: BelongsTo<typeof Lender>;

  @column()
  public creditCardVariantId: string;

  @belongsTo(() => CreditCardVariant)
  public creditCardVariant: BelongsTo<typeof CreditCardVariant>;

  @column()
  public creditCardNetworkId: string;

  @belongsTo(() => CreditCardNetwork)
  public creditCardNetwork: BelongsTo<typeof CreditCardNetwork>;

  @column()
  public isVerified: boolean;

  @column()
  public isDeleted: boolean;

  @column()
  public meta: CustomerCreditCardMetaType;
}
