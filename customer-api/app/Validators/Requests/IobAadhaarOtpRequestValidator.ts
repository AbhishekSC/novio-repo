import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobAadhaarOtpRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    aadhaar: schema.string({ trim: true }, [rules.aadhaar()]),
    email: schema.string.optional({ trim: true }, [rules.email(), rules.maxLength(30)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'aadhaar.required': 'Aadhaar number is required',
    'aadhaar.aadhaar': 'Please provide a valid 12-digit Aadhaar number',
    'email.email': 'Please provide a valid email address',
    'email.maxLength': 'Email must not exceed 30 characters',
  };
}
