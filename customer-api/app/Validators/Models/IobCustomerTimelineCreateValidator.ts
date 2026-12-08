import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';

export default class IobCustomerTimelineCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    iobCustomerDetailId: schema.number(),
    status: schema.enum(Object.values(IobStatusEnum)),
    subStatus: schema.enum.nullableAndOptional(Object.values(IobSubStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'status.required': 'Status is required',
    'status.enum': 'Please provide a valid status',
    'subStatus.enum': 'Please provide a valid sub-status',
  };
}
