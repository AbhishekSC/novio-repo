import { rules, schema } from '@ioc:Adonis/Core/Validator';
import {
  RewardsSubTransactionTypeEnum,
  RewardsSubTransactionPurposeEnum,
  RewardsSubTransactionStatusEnum,
} from 'App/Models/RewardsSubTransaction';
import Utils from 'App/Utils/Utils';

export default class RewardsSubTransactionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    type: schema.enum.optional(Object.values(RewardsSubTransactionTypeEnum)),
    coins: schema.number.optional(),
    purpose: schema.enum.optional(Object.values(RewardsSubTransactionPurposeEnum)),
    status: schema.enum.optional(Object.values(RewardsSubTransactionStatusEnum)),
    refundId: schema.string.optional([rules.maxLength(255)]),
    balanceBefore: schema.number.optional(),
    balanceAfter: schema.number.optional(),
    meta: schema.object.nullableAndOptional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.enum': 'Invalid type',
    'purpose.enum': 'Invalid purpose',
    'status.enum': 'Invalid status',
    'refundId.maxLength': 'Refund ID cannot exceed {{ options.maxLength }} characters',
  };
}
