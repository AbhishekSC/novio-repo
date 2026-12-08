import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';
import Utils from 'App/Utils/Utils';

export default class CustomerJourneyExperience extends BaseNumberIdModel {
  public static table = 'tbl_customer_journey_experiences';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public isEligibleForYesNovio: boolean;

  @column()
  public yesNovioStatus: CustomerNovioCardStatus;

  @column()
  public sbmNovioStatus: CustomerNovioCardStatus;

  @column()
  public dcbNovioStatus: CustomerNovioCardStatus;

  @column()
  public iobNovioStatus: CustomerNovioCardStatus;

  @column()
  public homeExperience: UserCategoryEnum;

  @column()
  public novioCardExperience: UserCategoryEnum;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
