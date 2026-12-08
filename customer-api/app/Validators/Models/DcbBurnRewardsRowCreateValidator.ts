import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbBurnRewardsRowCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional(),
    entityId: schema.string({ trim: true }, [rules.maxLength(100)]),
    customerId: schema.number(),
    rewardBurn: schema.number(),
    burnDate: schema.date(),
    rewardTransactionId: schema.number(),
    customerRewardId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    fileLogId: schema.number.optional(),
    includedInFile: schema.boolean.optional(),
    includedAt: schema.date.optional(),
    uploadedToSftp: schema.boolean.optional(),
    uploadedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'entityId.required': 'Entity ID is required',
    'entityId.maxLength': 'Entity ID cannot exceed 100 characters',
    'customerId.required': 'Customer ID is required',
    'rewardBurn.required': 'Reward burn amount is required',
    'burnDate.required': 'Burn date is required',
    'rewardTransactionId.required': 'Reward transaction ID is required',
  };
}
