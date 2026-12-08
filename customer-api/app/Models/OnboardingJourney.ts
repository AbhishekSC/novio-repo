import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import Utils from 'App/Utils/Utils';

export default class OnboardingJourney extends BaseNumberIdModel {
  public static table = 'tbl_onboarding_journies';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public journeyType: CustomerOnboardingJourneyTypeEnum;

  @column()
  public screen: RegistrationScreenEnum;

  @column()
  public image: string;

  @column()
  public header: string;

  @column()
  public order: number;

  @column()
  public clearCache: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
