import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class AdminDcbSpenseCallbackReportRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.date.optional({ format: 'yyyy-MM-dd' }),
    to: schema.date.optional({ format: 'yyyy-MM-dd' }),
    dcbSpenseWebhookName: schema.string.optional(),
    customerCode: schema.string.optional([rules.exists({ table: Customer.table, column: 'code' })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerCode.exists': 'Enter a valid Customer Code',
  };
}
