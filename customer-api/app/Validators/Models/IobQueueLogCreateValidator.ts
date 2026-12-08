import { schema } from '@ioc:Adonis/Core/Validator';
import { IobQueueLogStepEnum } from 'Contracts/enums/Iob';
import Utils from 'App/Utils/Utils';

export default class IobQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    iobCustomerDetailId: schema.number(),
    customerId: schema.number.optional(),
    step: schema.enum(Object.values(IobQueueLogStepEnum)),
    params: schema.object.optional().members({
      iobRazorpayOrderId: schema.number.optional(),
      appVersion: schema.string.optional(),
    }),
    processed: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    iobCustomerDetailId: 'Please provide valid IOB customer detail ID',
    step: 'Please provide valid step name',
  };
}
