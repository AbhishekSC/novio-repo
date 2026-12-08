import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RewardsAnalysisReportEnum } from 'Contracts/enums/Rewards';

export default class RewardAnalysisReportsQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    params: schema.object.optional().members({
      reportIds: schema.enum.optional(Object.values(RewardsAnalysisReportEnum)),
      fromDate: schema.string.optional(),
      toDate: schema.string.optional(),
    }),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    meta: schema.object.optional().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'params.reportIds.enum': 'Please provide valid report ids',
  };
}
