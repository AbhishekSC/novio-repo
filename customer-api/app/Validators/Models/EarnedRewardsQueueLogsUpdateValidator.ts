import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import Utils from 'App/Utils/Utils';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';

export default class EarnedRewardsQueueLogsUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    rewardTransactionId: schema.number.optional([rules.exists({ table: RewardsTransaction.table, column: 'id' })]),
    sourceRewardsQueueLogId: schema.number.optional(),
    source: schema.enum.optional(Object.values(RewardsSourceEnum)),
    payload: schema.object.optional().anyMembers(),
    rewardsEarnedDate: schema.date.optional(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.exists': 'Please provide a valid customer id',
    'rewardTransactionId.exists': 'Please provide a valid Reward Transaction id',
    'source.enum': 'Enter a valid Source',
  };
}
