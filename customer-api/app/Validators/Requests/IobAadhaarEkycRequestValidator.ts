import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobAadhaarEkycRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    otp: schema.string({ trim: true }, [rules.minLength(4), rules.maxLength(6)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'otp.required': 'OTP is required',
    'otp.minLength': 'OTP must be at least 4 digits',
    'otp.maxLength': 'OTP must be at most 6 digits',
  };
}
