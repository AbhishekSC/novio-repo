import { column } from '@ioc:Adonis/Lucid/Orm';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import BaseEnhancedModel from './BaseEnhancedModel';
import { AttributeAccessType, CustomerAccessControlType, ReportsAccessControlType } from 'Contracts/types/Core';

export default class Role extends BaseEnhancedModel {
  public static table = 'tbl_roles';

  @column()
  public id: AdminRolesEnum;

  @column()
  public creditCard: AttributeAccessType;

  @column()
  public personalLoan: AttributeAccessType;

  @column()
  public report: ReportsAccessControlType;

  @column()
  public valuePacks: AttributeAccessType;

  @column()
  public customer: CustomerAccessControlType;

  @column()
  public misUpload: CustomerAccessControlType;

  @column()
  public sbmWelcomeOfferUpload: AttributeAccessType;

  @column()
  public promotionalCoin: AttributeAccessType;

  @column()
  public referEarnPayoutUpload: AttributeAccessType;

  @column()
  public sbmUserRetentionUpload: AttributeAccessType;

  @column()
  public spendVoucherCode: AttributeAccessType;

  @column()
  public spendVoucherQualification: AttributeAccessType;
}
