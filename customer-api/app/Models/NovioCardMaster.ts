import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import Lender from './Lender';
import LenderProduct from './LenderProduct';
import { LenderEnum } from 'Contracts/enums/Lender';
import { NovioCardBenefitsType } from 'Contracts/types/NovioCards';

export default class NovioCardMaster extends BaseStringIdModel {
  public static table = 'tbl_novio_card_masters';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public lenderId: LenderEnum;

  @belongsTo(() => Lender, { foreignKey: 'lenderId' })
  public lender: BelongsTo<typeof Lender>;

  @column()
  public lenderProductId: string;

  @belongsTo(() => LenderProduct, { foreignKey: 'lenderProductId' })
  public lenderProduct: BelongsTo<typeof LenderProduct>;

  @column()
  public name: string;

  @column()
  public shortName: string | null;

  @column()
  public title: string;

  @column()
  public subTitle: string;

  @column()
  public cardImage: string;

  @column()
  public fdAmount: number | null;

  @column()
  public isSecured: boolean;

  @column()
  public benefits: NovioCardBenefitsType;

  @column()
  public order: number;

  @column()
  public isActive: boolean;
}
