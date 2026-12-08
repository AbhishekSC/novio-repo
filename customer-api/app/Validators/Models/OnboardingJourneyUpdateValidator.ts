import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';

export default class OnboardingJourneyUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    journeyType: schema.enum.optional(Object.values(CustomerOnboardingJourneyTypeEnum)),
    screen: schema.enum.optional(Object.values(RegistrationScreenEnum)),
    image: schema.string.optional({ trim: true }),
    order: schema.number.optional(),
    header: schema.string.optional({ trim: true }),
    clearCache: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'journeyType.enum': 'Please enter valid Journey Type',
    'screen.enum': 'Please enter valid Screen',
  };
}
