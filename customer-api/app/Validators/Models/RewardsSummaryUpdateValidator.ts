import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RewardsSummaryStatusEnum } from 'Contracts/enums/Rewards';

export default class RewardsSummaryUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    coins: schema.number.optional(),
    hold: schema.number.optional(),
    balance: schema.number.optional(),
    spent: schema.number.optional(),
    status: schema.enum.optional(Object.values(RewardsSummaryStatusEnum)),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Enter a valid status',
  };
}
