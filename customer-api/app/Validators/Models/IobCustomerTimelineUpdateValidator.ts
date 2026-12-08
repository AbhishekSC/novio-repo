import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';

export default class IobCustomerTimelineUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    iobCustomerDetailId: schema.number.optional(),
    status: schema.enum.optional(Object.values(IobStatusEnum)),
    subStatus: schema.enum.nullableAndOptional(Object.values(IobSubStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Please provide a valid status',
    'subStatus.enum': 'Please provide a valid sub-status',
  };
}
