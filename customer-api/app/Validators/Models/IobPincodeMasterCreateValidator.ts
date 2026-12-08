import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobPincodeMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pincode: schema.string({ trim: true }),
    description: schema.string.optional({ trim: true }),
    city: schema.string.optional({ trim: true }),
    state: schema.string.optional({ trim: true }),
    shortState: schema.string.optional({ trim: true }),
    iobCityCode: schema.string.optional({ trim: true }),
    iobStateCode: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pincode.required': 'Pincode is required',
  };
}
