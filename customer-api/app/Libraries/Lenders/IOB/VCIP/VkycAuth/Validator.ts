import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    token: schema.string({ trim: true }, [rules.maxLength(100)]),
    referenceNo: schema.string({ trim: true }, [rules.maxLength(100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'token.required': 'Token is required',
    'referenceNo.required': 'Reference No is required',
  };
}
