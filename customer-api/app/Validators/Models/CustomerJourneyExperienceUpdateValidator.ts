import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

export default class CustomerJourneyExperienceUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    isEligibleForYesNovio: schema.boolean.optional(),
    yesNovioStatus: schema.enum.optional(Object.values(CustomerNovioCardStatus)),
    sbmNovioStatus: schema.enum.optional(Object.values(CustomerNovioCardStatus)),
    dcbNovioStatus: schema.enum.optional(Object.values(CustomerNovioCardStatus)),
    iobNovioStatus: schema.enum.optional(Object.values(CustomerNovioCardStatus)),
    homeExperience: schema.enum.optional(Object.values(UserCategoryEnum)),
    novioCardExperience: schema.enum.optional(Object.values(UserCategoryEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'yesNovioStatus.enum': 'Invalid Yes Novio status',
    'sbmNovioStatus.enum': 'Invalid SBM Novio status',
    'dcbNovioStatus.enum': 'Invalid DCB Novio status',
    'iobNovioStatus.enum': 'Invalid IOB Novio status',
    'homeExperience.enum': 'Invalid home experience value',
    'novioCardExperience.enum': 'Invalid novio card experience value',
  };
}
