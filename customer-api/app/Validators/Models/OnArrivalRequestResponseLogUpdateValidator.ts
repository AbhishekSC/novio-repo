import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { OnArrivalWebhookTypeEnum } from 'App/Libraries/OnArrival/contracts';
import Utils from 'App/Utils/Utils';

export default class OnArrivalRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    webhookType: schema.enum.optional(Object.values(OnArrivalWebhookTypeEnum)),
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    refundSubTransactionId: schema.number.optional(),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional({ trim: true }),
    responseRaw: schema.string.optional({ trim: true }),
    response: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    statusCode: schema.number.optional([rules.unsigned()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'webhookType.enum': 'Invalid webhook type',
    'bookingTransactionId.number': 'Booking transaction ID must be a number',
    'refundSubTransactionId.number': 'Refund sub transaction ID must be a number',
    'customerId.number': 'Customer ID must be a number',
    'responseTime.number': 'Response time must be a number',
    'statusCode.number': 'Status code must be a number',
    'statusCode.unsigned': 'Status code must be unsigned',
  };
}
