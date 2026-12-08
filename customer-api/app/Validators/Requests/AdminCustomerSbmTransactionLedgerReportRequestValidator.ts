import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class AdminCustomerSbmTransactionLedgerRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.date({ format: 'yyyy-MM-dd' }),
    to: schema.date({ format: 'yyyy-MM-dd' }),
    customerCode: schema.string.optional([rules.alphaNum(), rules.maxLength(20)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'from.required': 'From Date is required',
    'to.required': 'To Date is required',
  };
}
