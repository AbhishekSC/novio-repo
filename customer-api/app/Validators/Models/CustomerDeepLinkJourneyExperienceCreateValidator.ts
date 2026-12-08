import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { LenderEnum } from 'Contracts/enums/Lender';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

export default class CustomerDeepLinkJourneyExperienceCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lender: schema.enum(Object.values(LenderEnum)),
    status: schema.enum(Object.values(CustomerNovioCardStatus)),
    homeExperience: schema.enum(Object.values(UserCategoryEnum)),
    novioCardExperience: schema.enum(Object.values(UserCategoryEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lender.required': 'Lender is required',
    'lender.enum': 'Invalid lender value',
    'status.required': 'Status is required',
    'status.enum': 'Invalid status value',
    'homeExperience.required': 'Home experience is required',
    'homeExperience.enum': 'Invalid home experience value',
    'novioCardExperience.required': 'Novio card experience is required',
    'novioCardExperience.enum': 'Invalid novio card experience value',
  };
}
