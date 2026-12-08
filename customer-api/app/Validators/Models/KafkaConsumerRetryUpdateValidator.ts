import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class KafkaConsumerRetryUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    novioCode: schema.string.optional({ trim: true }),
    topic: schema.string.optional({ trim: true }),
    payload: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    retryCount: schema.number.optional(),
    nextRetryAt: schema.date.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
