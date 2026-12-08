import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';

import BaseStringIdModel from './BaseStringIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';
import Lender from './Lender';
import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';

export default class CreditCardVariant extends BaseStringIdModel {
  public static table = 'tbl_credit_card_variants';

  @column()
  public lenderId: LenderEnum;

  @belongsTo(() => Lender)
  public lender: BelongsTo<typeof Lender>;

  @column()
  public name: string;

  @column()
  public image: string;

  @column()
  public savings: string;

  @column()
  public isActive: boolean;

  @column()
  public cardCodes: Record<CreditCardNetworkEnum, string>;
}
