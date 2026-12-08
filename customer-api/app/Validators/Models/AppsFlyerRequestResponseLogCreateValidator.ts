import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import AppsFlyerRequestResponseLog from 'App/Models/AppsFlyerRequestResponseLog';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: AppsFlyerRequestResponseLog.table, column: 'id' })]),
    step: schema.enum(Object.values(AppsFlyerEventEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'step.required': 'Step is required',
    'step.enum': 'Enter a valid step',
    'customerId.required': 'Customer ID is required',
    'customerId.exists': 'Customer does not exist',
    'lenderId.enum': 'Enter a valid lenderId',
  };
}
