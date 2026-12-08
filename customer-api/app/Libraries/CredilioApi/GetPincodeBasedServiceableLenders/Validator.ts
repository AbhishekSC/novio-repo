import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pincode: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
