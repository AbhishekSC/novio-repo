import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import Customer from './Customer';
import { PersonalLoanLeadStatusEnum } from 'Contracts/enums/PersonalLoan';
import { LenderEnum } from 'Contracts/enums/Lender';
import Utils from 'App/Utils/Utils';

export default class PersonalLoanLead extends BaseStringIdModel {
  public static table = 'tbl_personal_loan_leads';

  public get disableIdGeneration(): boolean {
    return false;
  }

  public generateUniqueId(): string {
    return Utils.uniqueString();
  }

  @column()
  public lenderId: LenderEnum;

  @column()
  public customerId: number;

  @column()
  public status: PersonalLoanLeadStatusEnum;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;
}
