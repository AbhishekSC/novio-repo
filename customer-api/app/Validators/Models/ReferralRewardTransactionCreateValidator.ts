import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import Utils from 'App/Utils/Utils';
import { NovioLenderEnum } from 'Contracts/enums/Customer';
import {
  JourneyStatusEnum,
  ReferEarnRecipientEnum,
  ReferEarnTransactionStatusEnum,
} from 'Contracts/enums/ReferEarnEnum';

export default class ReferralRewardTransactionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: ReferralRewardTransaction.table, column: 'id' })]),
    campaignId: schema.string.optional(),
    referrerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    refereeId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    recipientType: schema.enum(Object.values(ReferEarnRecipientEnum)),
    amount: schema.number.optional(),
    amountProcessed: schema.boolean.optional(),
    novioCoin: schema.number.optional(),
    novioCoinProcessed: schema.boolean.optional(),
    isRefereeThresHoldMet: schema.boolean.optional(),
    status: schema.enum.optional(Object.values(ReferEarnTransactionStatusEnum)),
    journeyStatus: schema.enum.optional(Object.values(JourneyStatusEnum)),
    error: schema.boolean.optional(),
    remark: schema.string.optional(),
    referralNumber: schema.number.optional(),
    eventProcessed: schema.boolean.optional(),
    referralHistoryId: schema.number.optional(),
    lenderId: schema.enum.optional(Object.values(NovioLenderEnum)),
    lenderLeadId: schema.number.optional(),
    utr: schema.string.optional(),
    disbursedDate: schema.date.optional(),
    processedAt: schema.date.optional(),
    comment: schema.string.optional(),
    isPayoutSent: schema.boolean.optional(),
    payoutSentAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
