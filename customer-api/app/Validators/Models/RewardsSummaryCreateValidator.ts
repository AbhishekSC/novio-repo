import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { RewardsSummaryStatusEnum, RewardsSummaryTypeEnum } from 'Contracts/enums/Rewards';

export default class RewardsSummaryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    type: schema.enum(Object.values(RewardsSummaryTypeEnum)),
    source: schema.string(),
    coins: schema.number(),
    hold: schema.number.optional(),
    spent: schema.number.optional(),
    balance: schema.number.optional(),
    status: schema.enum(Object.values(RewardsSummaryStatusEnum)),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'status.required': 'Status is required',
    'customerId.exists': 'Enter a valid customer id',
    'status.enum': 'Enter a valid status',
    'type.required': 'Type is required',
    'type.enum': 'Enter a valid type',
    'coins.required': 'Coins are required',
    'source.required': 'Source is required',
  };
}
