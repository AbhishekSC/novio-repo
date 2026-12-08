import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';

export default class DcbEarnedRewardsQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional(),
    documentId: schema.number(),
    fileLogId: schema.number.optional(),
    reportingDate: schema.date(),
    fileName: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    status: schema.enum(Object.values(DcbFileStatusEnum)),
    totalRecords: schema.number.optional(),
    processedRecords: schema.number.optional(),
    failedRecords: schema.number.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'documentId.required': 'Document ID is required',
    'reportingDate.required': 'Reporting date is required',
    'status.required': 'Status is required',
  };
}
