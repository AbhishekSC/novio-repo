import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import DcbRequestResponseLog from 'App/Models/DcbRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { DcbSpenseModuleEnum, DcbSpenseStepEnum } from 'Contracts/enums/DcbSpense';

export default class DcbRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: DcbRequestResponseLog.table, column: 'id' })]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    step: schema.enum(Object.values(DcbSpenseStepEnum)),
    module: schema.enum.nullableAndOptional(Object.values(DcbSpenseModuleEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.string.optional(),
    responseEncrypted: schema.object.optional().anyMembers(),
    requestEncrypted: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    status: schema.enum.nullableAndOptional(Object.values(ResponseStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is a required field',
    'step.required': 'Step id is required',
    'step.enum': 'Please enter a valid step',
    'module.enum': 'Please enter a valid module',
    'customerId.exists': 'Please Enter a valid customer id',
    'status.enum': 'Please enter a valid status',
  };
}
