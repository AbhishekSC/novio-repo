import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentWebhookLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    response: schema.object().anyMembers(),
    orderId: schema.string.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
    retryCount: schema.number.optional(),
    paymentGateway: schema.enum(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'response.required': 'webhook callback response is required',
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
