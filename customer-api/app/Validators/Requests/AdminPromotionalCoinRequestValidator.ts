import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class AdminShowPromotionalCoinsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number.optional(),
    limit: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
