import { schema } from '@ioc:Adonis/Core/Validator';
import { CleverTapWebhookEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import Utils from 'App/Utils/Utils';

export default class CleverTapWebhookLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    payload: schema.object().anyMembers(),
    params: schema.object().anyMembers(),
    eventName: schema.enum(Object.values(CleverTapWebhookEventEnum)),
    customerCode: schema.string.optional(),
    errorDetails: schema.string.optional(),
    remark: schema.string.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'payload.required': 'payload id is required',
    'eventName.required': 'Event name is required',
  };
}
