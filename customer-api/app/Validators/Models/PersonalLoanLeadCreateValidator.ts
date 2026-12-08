import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import { PersonalLoanLeadStatusEnum } from 'Contracts/enums/PersonalLoan';
import { LenderEnum } from 'Contracts/enums/Lender';
import Utils from 'App/Utils/Utils';

export default class PersonalLoanLeadCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    status: schema.enum(Object.values(PersonalLoanLeadStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'status.required': 'Status is required',
    'status.enum': 'Please provide a valid status',
  };
}
