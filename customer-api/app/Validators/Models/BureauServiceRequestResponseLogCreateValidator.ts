import { schema } from '@ioc:Adonis/Core/Validator';
import { BureauServiceStepEnum } from 'App/Libraries/BureauApiService/contracts/enums';
import Utils from 'App/Utils/Utils';
import { BureauServiceStatusEnum } from 'Contracts/enums/Bureau';

export default class BureauServiceRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    step: schema.enum(Object.values(BureauServiceStepEnum)),
    request: schema.object.optional().anyMembers(),
    response: schema.object.optional().anyMembers(),
    status: schema.enum(Object.values(BureauServiceStatusEnum)),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'step.required': 'Step is required',
    'step.enum': 'Provide a valid step',
    'status.required': 'Status is required',
    'status.enum': 'Provide a valid status',
  };
}
