import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayWebhookLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    iobCustomerDetailId: schema.number.optional(),
    customerId: schema.number.optional(),
    razorpayEventId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    iobRazorpayOrderId: schema.number.optional([rules.unsigned()]),
    iobRazorpayPaymentId: schema.number.optional([rules.unsigned()]),
    webhookBody: schema.string.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional(),
    remark: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    retryCount: schema.number.optional([rules.unsigned()]),
    source: schema.enum.optional(Object.values(RazorpayMidSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'retryCount.unsigned': 'Retry count must be a positive number',
    'source.enum': 'Invalid source',
  };
}
