import { schema, rules } from '@ioc:Adonis/Core/Validator';
import FirebaseAnalyticsRequestResponseLog from 'App/Models/FirebaseAnalyticsRequestResponseLog';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class FirebaseAnalyticsRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: FirebaseAnalyticsRequestResponseLog.table, column: 'id' })]),
    step: schema.string(),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'step.required': 'Step is required',
    'step.enum': 'Enter a valid step',
    'customerId.required': 'Customer ID is required',
    'customerId.exists': 'Customer does not exist',
  };
}
