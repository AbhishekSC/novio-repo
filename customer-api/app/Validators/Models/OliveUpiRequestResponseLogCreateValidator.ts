import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { OliveUpiStepEnum } from 'App/Libraries/OliveUpi/contract/enums';
import OliveUpiRequestResponseLog from 'App/Models/OliveUpiRequestResponseLog';
import Utils from 'App/Utils/Utils';

export default class OliveUpiRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: OliveUpiRequestResponseLog.table, column: 'id' })]),
    customerId: schema.number(),
    step: schema.enum(Object.values(OliveUpiStepEnum)),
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
    'step.enum': 'Provide a valid step',
    'step.required': 'Step id is required',
  };
}
