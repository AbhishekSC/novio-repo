import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GetDealsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    latitude: schema.string({ trim: true }, [rules.maxLength(100)]),
    longitude: schema.string({ trim: true }, [rules.maxLength(100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'latitude.required': 'Latitude is required',
    'longitude.required': 'Longitude is required',
  };
}
