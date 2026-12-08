import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SbmUserRetentionRetryQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    batchUpdateRowId: schema.number(),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'batchUpdateRowId.required': 'Batch update row ID is required',
  };
}
