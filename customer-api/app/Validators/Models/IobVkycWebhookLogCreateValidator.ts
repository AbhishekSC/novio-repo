import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobVkycWebhookLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    iobCustomerDetailId: schema.number.optional(),
    encryptedWebhookPayload: schema.object.optional().anyMembers(),
    decryptedData: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional(),
    processed: schema.boolean.optional(),
    retryCount: schema.number.optional(),
    processedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
