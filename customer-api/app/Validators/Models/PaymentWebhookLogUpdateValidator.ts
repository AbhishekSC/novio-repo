import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from '../../../contracts/enums/OnArrival';

export default class PaymentWebhookLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    response: schema.object.optional().anyMembers(),
    orderId: schema.string.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
    retryCount: schema.number.optional(),
    paymentGateway: schema.enum.optional(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
