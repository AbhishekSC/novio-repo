import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ReferEarnHistoryListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number.optional(),
    limit: schema.number.optional([rules.range(1, 100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
