import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DealsRecommendationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    brandCode: schema.string(),
    maxSaving: schema.number(),
    brandDisplayName: schema.string(),
    purchaseAmountByUser: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'brandCode.required': 'Brand code is required',
    'maxSaving.required': 'Max saving is required',
    'brandDisplayName.required': 'Brand display name is required',
  };
}
