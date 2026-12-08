import { column } from '@ioc:Adonis/Lucid/Orm';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import BaseStringIdModel from './BaseStringIdModel';

type BenefitsType = {
  points: {
    benefitId: string;
    label: string;
    included: boolean;
  }[];
};

type TagType = {
  text: string;
  color: string;
};

export default class IobFixedDepositMaster extends BaseStringIdModel {
  public static table = 'tbl_iob_fixed_deposit_master';

  @column({ isPrimary: true })
  public id: string;

  @column()
  public label: string;

  @column()
  public tag: TagType | null;

  @column()
  public amount: number;

  @column()
  public fdRange: string;

  @column()
  public savingsText: string;

  @column()
  public benefits: BenefitsType;

  @column()
  public isDefaultSelected: boolean;

  @column()
  public order: number;

  @column()
  public isActive: boolean;

  @column()
  public screen: CustomerScreenEnum.IOB_FD_SCREEN | CustomerScreenEnum.IOB_FD_SCREEN_V2;
}
