import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DynamicBannerWebhookPayloadValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.string(),
    image: schema.string(),
    order: schema.string(),
    screen: schema.string(),
    campaignName: schema.string(),
    section: schema.string.optional(),
    target: schema.string(),
    endDate: schema.string(),
    startDate: schema.string(),
    targetUrl: schema.string(),
    process: schema.boolean(),
    height: schema.number.optional(),
    width: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'image.required': 'image is required',
    'type.required': 'type is required',
    'order.required': 'order is required',
    'screen.required': 'screen is required',
    'campaignName.required': 'campaign name is required',
    'target.required': 'target is required',
    'endDate.required': 'endDate is required',
    'startDate.required': 'startDate is required',
    'targetUrl.required': 'targetUrl is required',
    'process.required': 'process is required',
  };
}
