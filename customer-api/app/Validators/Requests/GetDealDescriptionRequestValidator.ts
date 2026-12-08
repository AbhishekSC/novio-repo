import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GetDealDescriptionRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    brandCode: schema.string(),
    offerCode: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'brandCode.required': 'BrandCode is required',
    'offerCode.required': 'OfferCode is required',
  };
}
