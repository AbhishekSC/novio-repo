import { schema } from '@ioc:Adonis/Core/Validator';
import { RazorpayStepEnum } from 'App/Libraries/RazorPay/contracts';
import Utils from 'App/Utils/Utils';

export default class IobRazorpayRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    iobCustomerDetailId: schema.number.optional(),
    step: schema.enum.optional(Object.values(RazorpayStepEnum)),
    iobRazorpayOrderId: schema.number.optional(),
    request: schema.object.optional().anyMembers(),
    response: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.string.optional(),
    responseTime: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
