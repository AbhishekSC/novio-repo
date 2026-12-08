import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobEmailValidationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    email: schema.string({ trim: true }, [rules.email()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'email.required': 'Email is required',
    'email.email': 'Please provide a valid email address',
  };
}
