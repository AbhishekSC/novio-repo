import { schema, rules } from '@ioc:Adonis/Core/Validator';

import { ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';
import Customer from 'App/Models/Customer';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';
import Utils from 'App/Utils/Utils';

export default class ThriweRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: ThriweRequestResponseLog.table, column: 'id' })]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    customerValuePackId: schema.number.optional([rules.exists({ table: CustomerValuePack.table, column: 'id' })]),
    step: schema.enum(Object.values(ThriweStepEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'step.required': 'Step id is required',
  };
}
