import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    originalUrl: schema.string({}, [rules.url()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
