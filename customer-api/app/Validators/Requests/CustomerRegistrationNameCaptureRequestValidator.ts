import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerRegistrationNameCaptureRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fullName: schema.string({ trim: true }, [rules.maxLength(150), rules.minLength(3)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'fullName.required': 'Full Name is required',
    'fullName.maxLength': 'Name can be max {{ options.maxLength }} characters long',
    'fullName.minLength': 'Name must be minimum {{ options.minLength }} characters long',
  };
}
