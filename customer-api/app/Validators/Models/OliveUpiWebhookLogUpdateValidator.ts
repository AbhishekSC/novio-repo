import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { OliveUpiWebhookLogTransactionTypeEnum } from 'Contracts/enums/OliveUpi';

export default class OliveUpiWebhookLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([
      rules.exists({
        table: Customer.table,
        column: Customer.columnName('id'),
      }),
    ]),
    response: schema.object.optional().anyMembers(),
    url: schema.string.optional(),
    responseEncrypted: schema.object.optional().anyMembers(),
    transactionType: schema.enum.optional(Object.values(OliveUpiWebhookLogTransactionTypeEnum)),
    transactionId: schema.string.optional([rules.maxLength(64)]),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    isTransactionProcessed: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Please enter a valid customer id',
  };
}
