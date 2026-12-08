import { schema } from '@ioc:Adonis/Core/Validator';
import { IobTokenStepEnum } from 'App/Libraries/Lenders/IOB/contracts/enum';
import Utils from 'App/Utils/Utils';
import { IobApiStepEnum } from 'Contracts/enums/Iob';

export default class IobRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    iobCustomerDetailId: schema.number.optional(),
    step: schema.enum([...Object.values(IobApiStepEnum), ...Object.values(IobTokenStepEnum)]),
    request: schema.object.optional().anyMembers(),
    response: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    requestEncrypted: schema.string.optional(),
    responseEncrypted: schema.string.optional(),
    errorDetails: schema.string.optional(),
    responseTime: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
