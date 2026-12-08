import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerRegistrationVerifyOtpRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    otp: schema.number(),
    journeyType: schema.string.optional(),
    appsFlyerId: schema.string.optional(),
    deeplinkType: schema.string.optional(),
    securedCardVariation: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'otp.required': 'Otp is required',
  };
}
