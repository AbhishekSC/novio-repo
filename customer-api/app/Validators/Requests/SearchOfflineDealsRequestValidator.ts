import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SearchOfflineDealsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    term: schema.string(),
    latitude: schema.string(),
    longitude: schema.string(),
  });

  public messages = {
    'term.required': 'Search term is required',
    'latitude.required': 'Latitude is required',
    'longitude.required': 'Longitude is required',
  };

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
