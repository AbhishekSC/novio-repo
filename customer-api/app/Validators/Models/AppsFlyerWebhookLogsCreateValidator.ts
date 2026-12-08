import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerWebhookLogsCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: 'customers', column: 'id' })]),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    payload: schema.object().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional({ trim: true }),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Customer does not exist',
    'lenderId.enum': 'Enter a valid lenderId',
    'payload.required': 'Payload is required',
  };
}
