import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RewardsAnalysisReportEnum } from 'Contracts/enums/Rewards';

export default class RewardAnalysisReportsQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    params: schema.object().members({
      reportIds: schema.enum(Object.values(RewardsAnalysisReportEnum)),
      fromDate: schema.string(),
      toDate: schema.string(),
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
    'params.required': 'Params are required',
    'params.reportIds.required': 'Please provide at least one report id',
    'params.fromDate.required': 'Please provide from date',
    'params.toDate.required': 'Please provide to date',
    'params.reportIds.enum': 'Please provide valid report ids',
  };
}
