import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';

export default class OnboardingJourneyCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    journeyType: schema.enum(Object.values(CustomerOnboardingJourneyTypeEnum)),
    screen: schema.enum(Object.values(RegistrationScreenEnum)),
    image: schema.string({ trim: true }),
    header: schema.string.optional({ trim: true }),
    order: schema.number(),
    clearCache: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'journeyType.required': 'Journey Type is required',
    'journeyType.enum': 'Please enter valid Journey Type',
    'screen.required': 'Screen is required',
    'screen.enum': 'Please enter valid Screen',
    'image.required': 'Image is required',
    'order.required': 'Order is required',
  };
}
