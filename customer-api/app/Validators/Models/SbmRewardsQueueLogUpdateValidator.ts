import { schema } from '@ioc:Adonis/Core/Validator';
import { SbmRewardsQueueStatusEnum } from 'App/Queues/SbmRewardsQueue';
import Utils from 'App/Utils/Utils';

export default class SbmRewardsQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    retryCount: schema.number.optional(),
    status: schema.enum.optional(Object.values(SbmRewardsQueueStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Enter a valid status',
  };
}
