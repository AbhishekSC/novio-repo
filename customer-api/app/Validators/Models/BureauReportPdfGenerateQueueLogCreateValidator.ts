import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class BureauReportPdfGenerateQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    payload: schema.object().members({
      mobile: schema.number(),
      fullName: schema.string(),
      pan: schema.string.optional(),
    }),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Please provide valid customerId',
    'payload.mobile.required': 'Please provide valid mobile',
    'payload.fullName.required': 'Please provide valid fullName',
  };
}
