import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerSpendVoucherQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    adminId: schema.number(),
    documentId: schema.number(),
    success: schema.boolean.optional(),
    isCompleted: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'adminId.required': 'Please provide a valid admin id',
    'documentId.required': 'Please provide a valid document id',
  };
}
