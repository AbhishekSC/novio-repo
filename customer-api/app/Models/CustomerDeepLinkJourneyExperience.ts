import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class CustomerDeepLinkJourneyExperience extends BaseNumberIdModel {
  public static table = 'tbl_customer_deeplink_journey_experiences';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public lender: LenderEnum;

  @column()
  public status: CustomerNovioCardStatus;

  @column()
  public homeExperience: UserCategoryEnum;

  @column()
  public novioCardExperience: UserCategoryEnum;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
