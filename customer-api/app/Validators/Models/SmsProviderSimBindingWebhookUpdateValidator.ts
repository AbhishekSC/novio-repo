import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';
import Utils from 'App/Utils/Utils';

export default class SmsProviderSimBindingWebhookUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.string.optional({ trim: true }),
    provider: schema.enum.optional(Object.values(SimBindingServiceProviderEnum)),
    content: schema.string.optional({ trim: true }),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: Customer.columnName('id') })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Invalid Customer ID provided',
  };
}
