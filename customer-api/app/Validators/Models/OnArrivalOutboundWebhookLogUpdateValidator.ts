import { schema } from '@ioc:Adonis/Core/Validator';
import { OnArrivalOutboundWebhookStatusEnum } from 'App/Models/OnArrivalOutboundWebhookLog';
import Utils from 'App/Utils/Utils';

export default class OnArrivalOutboundWebhookLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    status: schema.enum.optional(Object.values(OnArrivalOutboundWebhookStatusEnum)),
    response: schema.object.optional().anyMembers(),
    statusCode: schema.number.optional(),
    responseTime: schema.number.optional(),
    retryCount: schema.number.optional(),
    errorDetails: schema.string.nullableAndOptional({ trim: true }),
    lastAttemptAt: schema.date.optional(),
    completedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Invalid status',
  };
}
