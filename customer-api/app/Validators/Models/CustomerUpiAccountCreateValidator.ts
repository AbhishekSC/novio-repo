import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import { CustomerUpiAccountTypeEnum } from 'Contracts/enums/OliveUpi';
import Utils from '../../Utils/Utils';

export default class CustomerUpiAccountCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.exists({
        table: Customer.table,
        column: Customer.columnName('id'),
      }),
    ]),
    vpa: schema.string({ trim: true }, [rules.maxLength(100)]),
    accountType: schema.string({ trim: true }, [rules.maxLength(20)]),
    type: schema.enum(Object.values(CustomerUpiAccountTypeEnum)),
    isPrimary: schema.boolean.optional(),
    isNovioCard: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'customerId.exists': 'Please enter a valid customer ID',
    'vpa.required': 'VPA is required',
    'accountType.required': 'Account type is required',
    'type.enum': 'Enter a valid account type',
  };
}
