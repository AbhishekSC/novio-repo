import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';

export default class RewardsTransactionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    status: schema.enum.optional(Object.values(RewardsTransactionStatusEnum)),
    displayMessage: schema.string.optional({ trim: true }),
    isDeleted: schema.boolean.optional(),
    earnedDate: schema.date.optional(),
    createdAt: schema.date.optional(),
    meta: schema.object.optional().members({
      voucher: schema.object.optional().anyMembers(),
      tier: schema.string.optional(),
      milestone: schema.number.optional(),
      remark: schema.string.optional(),
      dcbEarnedRewards: schema.object.optional().members({
        rowId: schema.number(),
        transactionId: schema.string(),
        entityId: schema.string(),
        fromDate: schema.string(),
        toDate: schema.string(),
        reportingDate: schema.string(),
        rowNumber: schema.number(),
        fileLogId: schema.number.optional(),
      }),
      upiTransactionId: schema.string.optional(),
      upiTransactionAmount: schema.number.optional(),
    }),
    isCoinsRefunded: schema.boolean.optional(),
    refundedCoins: schema.number.optional(),
    balanceBefore: schema.number.optional(),
    balanceAfter: schema.number.optional(),
    // DCB Earned Rewards specific columns
    dcbTransactionId: schema.string.optional({ trim: true }),
    dcbEntityId: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Enter a valid status',
  };
}
