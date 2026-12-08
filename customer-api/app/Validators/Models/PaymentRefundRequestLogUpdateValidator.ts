import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { PaymentRefundStatusEnum } from 'App/Models/PaymentRefundRequestLog';
import Utils from 'App/Utils/Utils';

export default class PaymentRefundRequestLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    paymentGatewayRefundId: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    status: schema.enum.optional(Object.values(PaymentRefundStatusEnum)),
    requestInitiatedAt: schema.date.optional(),
    apiCalledAt: schema.date.optional(),
    webhookReceivedAt: schema.date.optional(),
    meta: schema.object.nullableAndOptional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
    retryCount: schema.number.optional([rules.unsigned(), rules.range(0, 10)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'paymentGatewayRefundId.maxLength': 'Refund airpay id cannot exceed {{ options.maxLength }} characters',
    'status.enum': 'Enter a valid status',
    'retryCount.unsigned': 'Retry count must be a positive number',
    'retryCount.range': 'Retry count must be between {{ options.start }} and {{ options.stop }}',
  };
}
