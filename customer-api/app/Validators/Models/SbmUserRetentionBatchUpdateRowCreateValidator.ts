import { schema } from '@ioc:Adonis/Core/Validator';
import { ErrorTypeEnum } from 'App/Models/SbmUserRetentionBatchUpdateRow';
import Utils from 'App/Utils/Utils';

export default class SbmUserRetentionBatchUpdateRowCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    logId: schema.number(),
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
    'logId.required': 'Log ID is required',
    'customerCode.required': 'Customer code is required',
    'srNumber.required': 'SR Number is required',
    'description.required': 'Description is required',
    'errorType.enum': `Invalid error type`,
  };
}
