import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CalculatedDealDiscountRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    brandCode: schema.string(),
    purchaseAmount: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'brandCode.required': 'BrandCode is required',
    'purchaseAmount.required': 'Purchase amount is required',
  };
}
