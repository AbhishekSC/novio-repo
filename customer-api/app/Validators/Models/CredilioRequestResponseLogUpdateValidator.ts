import { schema } from '@ioc:Adonis/Core/Validator';
import { CredilioApiStatusEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import Utils from 'App/Utils/Utils';

export default class CredilioRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    status: schema.enum.optional(Object.values(CredilioApiStatusEnum)),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.requiredIfNotExists': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'customerRegistrationId.exists': 'Please provide a valid customer registration id',
    'step.required': 'Step is required',
    'step.enum': 'Provide a valid step',
    'status.required': 'Status is required',
    'status.enum': 'Provide a valid status',
  };
}
