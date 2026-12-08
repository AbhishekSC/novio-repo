import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbEarnedRewardsRowCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional(),
    dcbEarnedRewardsQueueLogId: schema.number(),
    fileLogId: schema.number.optional(),
    rowNumber: schema.number(),
    transactionId: schema.string({ trim: true }),
    entityId: schema.string({ trim: true }),
    fromDateTime: schema.string({ trim: true }),
    toDateTime: schema.string({ trim: true }),
    pointsEarned: schema.string({ trim: true }),
    reportingDate: schema.string({ trim: true }),
    isValid: schema.boolean.optional(),
    validationErrors: schema.object.optional().anyMembers(),
    processingStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    processingError: schema.string.optional({ trim: true }),
    processedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'dcbEarnedRewardsQueueLogId.required': 'DCB Earned Rewards Queue Log ID is required',
    'rowNumber.required': 'Row number is required',
    'transactionId.required': 'Transaction ID is required',
    'entityId.required': 'Entity ID is required',
    'fromDateTime.required': 'From date time is required',
    'fromDateTime.string': 'From date time must be a string',
    'toDateTime.required': 'To date time is required',
    'toDateTime.string': 'To date time must be a string',
    'pointsEarned.required': 'Points earned is required',
    'pointsEarned.string': 'Points earned must be a string',
    'reportingDate.required': 'Reporting date is required',
    'reportingDate.string': 'Reporting date must be a string',
  };
}
