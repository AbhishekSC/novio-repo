import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class KaleyraWebhookLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    response: schema.object().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'response.required': 'webhook callback response is required',
  };
}
