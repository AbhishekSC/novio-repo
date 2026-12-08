import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';

export default class CustomerJourneyExperienceCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    isEligibleForYesNovio: schema.boolean(),
    yesNovioStatus: schema.enum(Object.values(CustomerNovioCardStatus)),
    sbmNovioStatus: schema.enum(Object.values(CustomerNovioCardStatus)),
    dcbNovioStatus: schema.enum(Object.values(CustomerNovioCardStatus)),
    iobNovioStatus: schema.enum(Object.values(CustomerNovioCardStatus)),
    homeExperience: schema.enum(Object.values(UserCategoryEnum)),
    novioCardExperience: schema.enum(Object.values(UserCategoryEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'isEligibleForYesNovio.required': 'Yes Novio eligibility is required',
    'yesNovioStatus.required': 'Yes Novio status is required',
    'yesNovioStatus.enum': 'Invalid Yes Novio status',
    'sbmNovioStatus.required': 'SBM Novio status is required',
    'sbmNovioStatus.enum': 'Invalid SBM Novio status',
    'dcbNovioStatus.required': 'DCB Novio status is required',
    'dcbNovioStatus.enum': 'Invalid DCB Novio status',
    'iobNovioStatus.required': 'IOB Novio status is required',
    'iobNovioStatus.enum': 'Invalid IOB Novio status',
    'homeExperience.required': 'Home experience is required',
    'homeExperience.enum': 'Invalid home experience value',
    'novioCardExperience.required': 'Novio card experience is required',
    'novioCardExperience.enum': 'Invalid novio card experience value',
  };
}
