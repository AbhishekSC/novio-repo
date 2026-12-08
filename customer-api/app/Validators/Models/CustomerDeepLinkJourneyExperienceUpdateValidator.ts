import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { LenderEnum } from 'Contracts/enums/Lender';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

export default class CustomerDeepLinkJourneyExperienceUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lender: schema.enum.optional(Object.values(LenderEnum)),
    status: schema.enum.optional(Object.values(CustomerNovioCardStatus)),
    homeExperience: schema.enum.optional(Object.values(UserCategoryEnum)),
    novioCardExperience: schema.enum.optional(Object.values(UserCategoryEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lender.enum': 'Invalid lender value',
    'status.enum': 'Invalid status value',
    'homeExperience.enum': 'Invalid home experience value',
    'novioCardExperience.enum': 'Invalid novio card experience value',
  };
}
