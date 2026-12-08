import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class BureauReportQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    report: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.nullableAndOptional(),
    errorDetails: schema.string.nullableAndOptional({ trim: true }),
    retryCount: schema.number.optional(),
    remark: schema.string.optional({ trim: true }),
    isRefresh: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
  };
}
