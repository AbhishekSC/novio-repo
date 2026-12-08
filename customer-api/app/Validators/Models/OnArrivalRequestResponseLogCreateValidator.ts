import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { OnArrivalWebhookTypeEnum } from 'App/Libraries/OnArrival/contracts';
import Utils from 'App/Utils/Utils';

export default class OnArrivalRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    webhookType: schema.enum(Object.values(OnArrivalWebhookTypeEnum)),
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number(),
    refundSubTransactionId: schema.number.optional(),
    request: schema.object().anyMembers(),
    requestRaw: schema.string({ trim: true }),
    responseRaw: schema.string({ trim: true }),
    response: schema.object().anyMembers(),
    responseTime: schema.number(),
    statusCode: schema.number([rules.unsigned()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'webhookType.required': 'Webhook type is required',
    'webhookType.enum': 'Invalid webhook type',
    'bookingTransactionId.required': 'Booking transaction ID is required',
    'bookingTransactionId.number': 'Booking transaction ID must be a number',
    'refundSubTransactionId.number': 'Refund sub transaction ID must be a number',
    'customerId.number': 'Customer ID must be a number',
    'request.required': 'Request is required',
    'requestRaw.required': 'Request raw is required',
    'responseRaw.required': 'Response raw is required',
    'response.required': 'Response is required',
    'responseTime.required': 'Response time is required',
    'responseTime.number': 'Response time must be a number',
    'statusCode.required': 'Status code is required',
    'statusCode.number': 'Status code must be a number',
    'statusCode.unsigned': 'Status code must be unsigned',
  };
}
