import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DealListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    brands: schema.array.optional().members(schema.string()),
    categories: schema.array.optional().members(schema.string()),
    cards: schema.array.optional().members(schema.string()),
    latitude: schema.string.optional(),
    longitude: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
