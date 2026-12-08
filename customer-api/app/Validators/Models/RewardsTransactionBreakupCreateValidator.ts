import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class RewardsTransactionBreakupCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    rewardsTransactionId: schema.number(),
    rewardsSummaryId: schema.number(),
    coins: schema.number(),
    isDeleted: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'rewardsTransactionId.required': 'Rewards transaction  id is required',
    'rewardsSummaryId.required': 'Rewards summary id is required',
    'coins.required': 'Coins are required',
  };
}
