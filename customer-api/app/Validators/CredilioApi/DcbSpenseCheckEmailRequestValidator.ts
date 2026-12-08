import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbSpenseCheckEmailRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    email: schema.string({ trim: true }, [rules.email()]),
    mobile: schema.string.optional({ trim: true }, [rules.phone()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'email.required': 'Email is required',
    'email.email': 'Enter a valid email',
    'mobile.phone': 'Enter a valid mobile number',
  };
}
