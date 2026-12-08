import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AssignSpendVoucherToCardIssuedCustomerRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.unsigned()]),
    cardIssuedDate: schema.date({ format: 'yyyy-MM-dd' }),
    fdAmount: schema.number([rules.unsigned()]),
    lender: schema.enum.optional(Object.values(LenderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'cardIssuedDate.required': 'Card issued date is required',
    'fdAmount.required': 'FD amount is required',
    'lender.enum': 'Please provide valid lender',
  };
}
