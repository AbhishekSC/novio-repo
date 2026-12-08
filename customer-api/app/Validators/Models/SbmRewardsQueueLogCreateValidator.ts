import { schema, rules } from '@ioc:Adonis/Core/Validator';
import SbmRewardsQueueLog from 'App/Models/SbmRewardsQueueLog';
import { SbmRewardsQueueStatusEnum } from 'App/Queues/SbmRewardsQueue';
import Utils from 'App/Utils/Utils';

export default class SbmRewardsQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: SbmRewardsQueueLog.table, column: 'id' })]),
    groupId: schema.string(),
    page: schema.number(),
    limit: schema.number(),
    requestDate: schema.string(),
    response: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    status: schema.enum(Object.values(SbmRewardsQueueStatusEnum)),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'groupId.required': 'Group id is required',
    'page.required': 'Page is required',
    'limit.required': 'Limit is required',
    'requestDate.required': 'Request date is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
  };
}
