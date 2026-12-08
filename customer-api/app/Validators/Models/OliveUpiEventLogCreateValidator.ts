import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class OliveUpiEventLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.exists({
        table: Customer.table,
        column: Customer.columnName('id'),
      }),
    ]),
    eventName: schema.string.optional(),
    mode: schema.string.optional(),
    eventData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'customerId.exists': 'Please enter a valid customer id',
  };
}
