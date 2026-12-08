import { schema, rules } from '@ioc:Adonis/Core/Validator';
import {
  RewardsSubTransactionTypeEnum,
  RewardsSubTransactionPurposeEnum,
  RewardsSubTransactionStatusEnum,
} from 'App/Models/RewardsSubTransaction';
import Utils from 'App/Utils/Utils';

export default class RewardsSubTransactionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    rewardsTransactionId: schema.number(),
    type: schema.enum(Object.values(RewardsSubTransactionTypeEnum)),
    coins: schema.number(),
    purpose: schema.enum(Object.values(RewardsSubTransactionPurposeEnum)),
    status: schema.enum(Object.values(RewardsSubTransactionStatusEnum)),
    refundId: schema.string.optional({}, [rules.maxLength(50)]),
    balanceBefore: schema.number(),
    balanceAfter: schema.number(),
    meta: schema.object.nullableAndOptional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'rewardsTransactionId.required': 'Rewards transaction ID is required',
    'type.required': 'Type is required',
    'type.enum': 'Invalid type',
    'coins.required': 'Coins is required',
    'purpose.required': 'Purpose is required',
    'purpose.enum': 'Invalid purpose',
    'status.required': 'Status is required',
    'status.enum': 'Invalid status',
    'refundId.maxLength': 'Refund ID cannot exceed {{ options.maxLength }} characters',
    'balanceBefore.required': 'Balance before is required',
    'balanceAfter.required': 'Balance after is required',
  };
}
