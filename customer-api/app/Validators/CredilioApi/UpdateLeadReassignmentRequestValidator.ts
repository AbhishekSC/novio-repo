import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class UpdateLeadReassignmentRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerLeadId: schema.number(),
    lenderId: schema.enum(Object.values(LenderEnum) as LenderEnum[]),
    channelName: schema.string.nullableAndOptional({ trim: true }),
    advisorCode: schema.string({ trim: true }),
    assignedAdvisor: schema.string({ trim: true }),
    organizationName: schema.string.optional({ trim: true }),
    organizationCode: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerLeadId.required': 'Customer lead ID is required',
    'advisorCode.required': 'Advisor code is required',
  };
}
