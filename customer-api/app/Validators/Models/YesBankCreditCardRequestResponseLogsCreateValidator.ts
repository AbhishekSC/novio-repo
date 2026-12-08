import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { YesBankCreditCardStepEnum } from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class YesBankCreditCardRequestResponseLogsCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    step: schema.enum(Object.values(YesBankCreditCardStepEnum)),
    request: schema.object().anyMembers(),
    requestRaw: schema.string(),
    encryptedRequest: schema.string(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    encryptedResponse: schema.string(),
    errorDetails: schema.object.optional().anyMembers(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is a required field',
    'step.required': 'Step id is required',
    'step.enum': 'Please enter a valid step',
    'module.enum': 'Please enter a valid module',
  };
}
