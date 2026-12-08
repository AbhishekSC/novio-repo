import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    refundId: schema.string({}, [rules.minLength(1)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'refundId.required': 'Refund ID is required',
    'refundId.minLength': 'Refund ID cannot be empty',
  };
}
