import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class UpiWebhookEventLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    upiTransactionId: schema.string(),
    payload: schema.object().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    remarks: schema.string.optional({ trim: true }, [rules.maxLength(500)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'customerId.exists': 'Please enter a valid customer id',
    'upiTransactionId.required': 'UPI transaction ID is required',
    'upiTransactionId.exists': 'Please enter a valid UPI transaction id',
    'payload.required': 'Payload is required',
  };
}
