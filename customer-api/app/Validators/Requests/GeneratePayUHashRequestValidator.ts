import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GeneratePayuHashRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    hashString: schema.string({ trim: true }),
    hashName: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'hashString.required': 'hashString is required',
    'hashName.required': 'hashName is required',
  };
}
