import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbEarnedRewardsRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    dcbEarnedRewardsQueueLogId: schema.number.optional(),
    fileLogId: schema.number.optional(),
    rowNumber: schema.number.optional(),
    fromDateTime: schema.date.optional(),
    toDateTime: schema.date.optional(),
    pointsEarned: schema.number.optional(),
    reportingDate: schema.date.optional(),
    isValid: schema.boolean.optional(),
    validationErrors: schema.object.optional().anyMembers(),
    processingStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    processingError: schema.string.optional({ trim: true }),
    processedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
