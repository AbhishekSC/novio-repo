import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class AdminRewardsTransactionHistoryRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number.optional([rules.range(1, 999999)]),
    limit: schema.number.optional([rules.unsigned()]),
    customerId: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'page.range': 'Page must be greater then 0',
    'customerId.required': 'Customer id is required',
  };
}
