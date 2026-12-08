import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    paymentId: schema.string({}, [rules.minLength(1)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'paymentId.required': 'Payment ID is required',
    'paymentId.minLength': 'Payment ID cannot be empty',
  };
}
