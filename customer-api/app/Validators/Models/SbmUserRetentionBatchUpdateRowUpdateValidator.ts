import { schema } from '@ioc:Adonis/Core/Validator';
import { ErrorTypeEnum } from 'App/Models/SbmUserRetentionBatchUpdateRow';

import Utils from 'App/Utils/Utils';

export default class SbmUserRetentionBatchUpdateRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    logId: schema.number.optional(),
    customerCode: schema.string.optional({ trim: true }),
    srNumber: schema.string.optional({ trim: true }),
    description: schema.string.optional({ trim: true }),
    response: schema.string.optional({ trim: true }),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorType: schema.enum.optional(Object.values(ErrorTypeEnum)),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'errorType.enum': `Invalid error type`,
  };
}
