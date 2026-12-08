import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { OnArrivalWebhookProcessingStatusEnum } from 'App/Models/OnArrivalWebhookLog';
import Utils from 'App/Utils/Utils';

export default class OnArrivalWebhookLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventType: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    payload: schema.object().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    processingStatus: schema.enum.optional(Object.values(OnArrivalWebhookProcessingStatusEnum)),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.nullableAndOptional({ trim: true }),
    retryCount: schema.number.optional(),
    onArrivalOrderId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'eventType.required': 'Event type is required',
    'eventType.maxLength': 'Event type cannot exceed {{ options.maxLength }} characters',
    'payload.required': 'Payload is required',
    'processingStatus.enum': 'Invalid processing status',
    'onArrivalOrderId.maxLength': 'OnArrival order ID cannot exceed {{ options.maxLength }} characters',
  };
}
