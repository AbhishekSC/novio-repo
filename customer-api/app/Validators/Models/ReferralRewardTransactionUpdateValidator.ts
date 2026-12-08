import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioLenderEnum } from 'Contracts/enums/Customer';
import { ReferEarnRecipientEnum, ReferEarnTransactionStatusEnum } from 'Contracts/enums/ReferEarnEnum';

export default class ReferralRewardTransactionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    campaignId: schema.string.optional(),
    referrerId: schema.number.optional(),
    refereeId: schema.number.optional(),
    recipientType: schema.enum.optional(Object.values(ReferEarnRecipientEnum)),
    amount: schema.number.optional(),
    amountProcessed: schema.boolean.optional(),
    eventProcessed: schema.boolean.optional(),
    novioCoin: schema.number.optional(),
    journeyStatus: schema.string.optional(),
    referralNumber: schema.number.optional(),
    referralHistoryId: schema.number.optional(),
    lenderId: schema.enum.optional(Object.values(NovioLenderEnum)),
    lenderLeadId: schema.number.optional(),
    novioCoinProcessed: schema.boolean.optional(),
    isRefereeThresHoldMet: schema.boolean.optional(),
    status: schema.enum.optional(Object.values(ReferEarnTransactionStatusEnum)),
    error: schema.boolean.optional(),
    remark: schema.string.optional(),
    utr: schema.string.optional(),
    disbursedDate: schema.date.optional(),
    processedAt: schema.date.optional(),
    comment: schema.string.optional(),
    isPayoutSent: schema.boolean.optional(),
    payoutSentAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
