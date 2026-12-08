import { column } from '@ioc:Adonis/Lucid/Orm';
import { LenderEnum } from 'Contracts/enums/Lender';
import BaseStringIdModel from './BaseStringIdModel';

export type PersonalLoanDetailType = {
  key: string;
  value: string;
};

export default class PersonalLoanMaster extends BaseStringIdModel {
  public static table = 'tbl_personal_loan_masters';

  @column()
  public lenderId: LenderEnum;

  @column()
  public title: string;

  @column()
  public icon: string;

  @column()
  public description: string;

  @column()
  public details: { list: PersonalLoanDetailType[] };

  @column()
  public loanAmount: number;

  @column()
  public keyHighlight: string;

  @column()
  public ctaText: string;

  @column()
  public ctaUrl: string;

  @column()
  public isActive: boolean;

  @column()
  public order: number;

  @column()
  public meta: Record<string, unknown> | null;
}
