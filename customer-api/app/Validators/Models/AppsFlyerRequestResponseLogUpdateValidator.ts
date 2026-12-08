import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Customer does not exist',
    'lenderId.enum': 'Enter a valid lenderId',
  };
}
