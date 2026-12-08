import { column } from '@ioc:Adonis/Lucid/Orm';
import { LenderEnum } from 'Contracts/enums/Lender';
import BaseNumberIdModel from './BaseNumberIdModel';
import { FixeraIssuerEnum } from 'App/Libraries/Fixera/contracts';

type FixedDepositMetaType = {
  senior: boolean;
  tax: boolean;
  women: boolean;
  renewal: boolean;
};

export default class FixedDepositMaster extends BaseNumberIdModel {
  public static table = 'tbl_fixed_deposit_masters';

  @column()
  public lenderId: LenderEnum;

  @column()
  public issuerId: FixeraIssuerEnum;

  @column()
  public issuer: string;

  @column()
  public isActive: boolean;

  @column()
  public order: number;

  @column()
  public keyHighlight: string;

  @column()
  public tenure: number;

  @column()
  public amount: number;

  @column()
  public payout: string;

  @column()
  public redirect: string;

  @column()
  public interestRate: number;

  @column()
  public gradient: string;

  @column()
  public icon: string;

  @column()
  public meta: FixedDepositMetaType;
}
