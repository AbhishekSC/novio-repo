import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CleverTapWebhookEventEnum } from 'App/Libraries/CleverTap/contract/enums';

export default class CleverTapWebhookLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    payload: schema.object.optional().anyMembers(),
    params: schema.object.optional().anyMembers(),
    eventName: schema.enum.optional(Object.values(CleverTapWebhookEventEnum)),
    customerCode: schema.string.optional(),
    errorDetails: schema.string.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
