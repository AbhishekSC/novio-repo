import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { IobWebhookEventCategoryEnum } from 'Contracts/enums/Iob';

export default class CustomerIobWebhookTimelineUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventName: schema.string.optional(),
    status: schema.string.optional(),
    subStatus: schema.string.nullableAndOptional(),
    eventCategory: schema.enum.optional(Object.values(IobWebhookEventCategoryEnum)),
    eventCreatedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'eventCategory.enum': 'Please enter a valid event category',
  };
}
