import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { YesBankCreditCardStepEnum } from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class YesBankCustomerActionLogsUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    step: schema.enum.optional(Object.values(YesBankCreditCardStepEnum)),
    meta: schema.object.nullableAndOptional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
