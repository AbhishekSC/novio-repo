import { schema } from '@ioc:Adonis/Core/Validator';
import { NovioScoreApiStatusEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import Utils from 'App/Utils/Utils';

export default class NovioScoreRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    request: schema.object.optional().anyMembers(),
    response: schema.object.optional().anyMembers(),
    status: schema.enum.optional(Object.values(NovioScoreApiStatusEnum)),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.requiredIfNotExists': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'step.required': 'Step is required',
    'step.enum': 'Provide a valid step',
    'status.required': 'Status is required',
    'status.enum': 'Provide a valid status',
  };
}
