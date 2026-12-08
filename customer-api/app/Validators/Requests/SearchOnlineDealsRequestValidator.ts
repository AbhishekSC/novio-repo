import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SearchOnlineDealsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    term: schema.string(),
  });

  public messages = {
    'term.required': 'Search term is required',
  };

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
