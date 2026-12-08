import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { OnArrivalNotificationProcessingStatusEnum } from 'App/Models/OnArrivalNotificationLog';
import Utils from 'App/Utils/Utils';

export default class OnArrivalNotificationLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    notificationType: schema.string({ trim: true }, [rules.maxLength(100)]),
    notificationId: schema.string({ trim: true }, [rules.maxLength(100)]),
    payload: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    processingStatus: schema.enum.optional(Object.values(OnArrivalNotificationProcessingStatusEnum)),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.nullableAndOptional({ trim: true }),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'notificationType.required': 'Notification type is required',
    'notificationType.maxLength': 'Notification type cannot exceed {{ options.maxLength }} characters',
    'notificationId.required': 'Notification ID is required',
    'notificationId.maxLength': 'Notification ID cannot exceed {{ options.maxLength }} characters',
    'processingStatus.enum': 'Processing status must be a valid status',
  };
}
