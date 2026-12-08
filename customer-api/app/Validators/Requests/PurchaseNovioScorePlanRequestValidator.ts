import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class PurchaseNovioScorePlanRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    planId: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'planId.required': 'Plan id is required',
  };
}
