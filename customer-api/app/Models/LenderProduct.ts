import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import Lender from './Lender';
import { LenderEnum } from 'Contracts/enums/Lender';
import { CreditCardSubProductEnum, ProductEnum } from 'Contracts/enums/ProductEnum';

export default class LenderProduct extends BaseStringIdModel {
  public static table = 'tbl_lender_products';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public name: string;

  @column()
  public lenderId: LenderEnum;

  @belongsTo(() => Lender, { foreignKey: 'lenderId' })
  public lender: BelongsTo<typeof Lender>;

  @column()
  public productId: ProductEnum;

  @column()
  public subProductId: CreditCardSubProductEnum | null;

  @column()
  public isActive: boolean;

  @column()
  public issuedReapplyDays: number;

  @column()
  public rejectedReapplyDays: number;

  @column()
  public logo: string | null;

  @column()
  public icon: string | null;

  @column()
  public order: number;

  @column()
  public isAppActive: boolean;

  @column()
  public isWebActive: boolean;

  @column()
  public shortName: string | null;
}
