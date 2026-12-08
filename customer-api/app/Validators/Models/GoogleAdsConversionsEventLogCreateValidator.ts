import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GoogleAdsConversionsEventLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    eventName: schema.string(),
    gclId: schema.string(),
    conversionValue: schema.number(),
    lenderId: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'customerId.number': 'Customer ID must be a number',
    'eventName.required': 'Event name is required',
    'eventName.string': 'Event name must be a string',
    'gclId.required': 'GCLID is required',
    'gclId.string': 'GCLID must be a string',
    'conversionValue.required': 'Conversion value is required',
    'conversionValue.number': 'Conversion value must be a number',
  };
}
