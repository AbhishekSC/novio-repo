import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import AppsFlyerQueueLog from 'App/Models/AppsFlyerQueueLog';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerQueueLogsCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: AppsFlyerQueueLog.table, column: 'id' })]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    step: schema.enum.optional(Object.values(AppsFlyerEventEnum)),
    params: schema.object().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Please provide valid customerId',
    'lenderId.enum': 'Please provide valid lenderId',
    'step.enum': 'Please provide valid step name',
  };
}
