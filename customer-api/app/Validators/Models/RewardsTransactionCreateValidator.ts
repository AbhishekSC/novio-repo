import { rules, schema } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Utils from 'App/Utils/Utils';
import {
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from 'Contracts/enums/Rewards';

export default class RewardsTransactionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    voucherId: schema.string.optional(),
    bookingTransactionId: schema.number.optional(),
    type: schema.enum(Object.values(RewardsTransactionTypeEnum)),
    source: schema.string.optional([
      rules.requiredWhen('RewardsTransactionTypeEnum', '=', RewardsTransactionTypeEnum.CREDIT),
    ]),
    displayMessage: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    amount: schema.number.optional(),
    coins: schema.number(),
    status: schema.enum(Object.values(RewardsTransactionStatusEnum)),
    balanceBefore: schema.number.optional(),
    balanceAfter: schema.number.optional(),
    refundedCoins: schema.number.optional(),
    purpose: schema.enum(Object.values(RewardsTransactionPurposeEnum)),
    transactionId: schema.number.optional([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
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
    upiTransactionId: schema.string.optional(),
    isDeleted: schema.boolean.optional(),
    earnedDate: schema.date.optional(),
    createdAt: schema.date.optional(),
    isCoinsRefunded: schema.boolean.optional(),
    // DCB Earned Rewards specific columns
    dcbTransactionId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    dcbEntityId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
    'type.required': 'Type is required',
    'type.enum': 'Enter a valid type',
    'coins.required': 'Coins are required',
    'amount.required': 'Amount is required',
    'voucherId.required': 'Voucher id is required',
    'transactionId.exists': 'Enter a valid transaction id',
    'source.requiredWhen': 'Source is required',
    'purpose.required': 'Purpose is required',
    'purpose.enum': 'Enter a valid purpose',
    'displayMessage.maxLength': 'Display message cannot exceed {{ options.maxLength }} characters',
  };
}
