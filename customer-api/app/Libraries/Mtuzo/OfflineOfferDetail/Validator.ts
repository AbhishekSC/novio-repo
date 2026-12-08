import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { MtuzoAction } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    action: schema.enum(Object.values(MtuzoAction)),
    latitude: schema.number(),
    longitude: schema.number(),
    offerCode: schema.string(),
    outletCode: schema.string(),
    iso: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
