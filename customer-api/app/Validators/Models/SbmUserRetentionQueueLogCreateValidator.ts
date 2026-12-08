import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SbmUserRetentionQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    documentId: schema.number(),
    adminId: schema.number(),
    success: schema.boolean.optional(),
    isCompleted: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'documentId.required': 'Document Id is required',
    'adminId.required': 'Admin Id is required',
  };
}
