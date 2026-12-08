import { schema } from '@ioc:Adonis/Core/Validator';
import {
  OnArrivalOutboundWebhookTypeEnum,
  OnArrivalOutboundWebhookStatusEnum,
} from 'App/Models/OnArrivalOutboundWebhookLog';
import Utils from 'App/Utils/Utils';

export default class OnArrivalOutboundWebhookLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    webhookType: schema.enum(Object.values(OnArrivalOutboundWebhookTypeEnum)),
    status: schema.enum.optional(Object.values(OnArrivalOutboundWebhookStatusEnum)),
    bookingTransactionId: schema.number(),
    refundSubTransactionId: schema.number.optional(),
    request: schema.object().anyMembers(),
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
    'customerId.required': 'Customer ID is required',
    'webhookType.required': 'Webhook type is required',
    'webhookType.enum': 'Invalid webhook type. Must be PAYMENT or REFUND',
    'status.enum': 'Invalid status',
    'bookingTransactionId.required': 'Booking transaction ID is required',
  };
}
