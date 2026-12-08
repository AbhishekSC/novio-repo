import { rules, schema } from '@ioc:Adonis/Core/Validator';
import ReferEarnRewardQueueLog from 'App/Models/ReferEarnRewardQueueLog';
import Utils from 'App/Utils/Utils';

export default class ReferEarnRewardRowCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    referEarnRewardQueueId: schema.number([rules.exists({ table: ReferEarnRewardQueueLog.table, column: 'id' })]),
    referralTransactionId: schema.number.optional(),
    vpaId: schema.string.optional({ trim: true }),
    novioId: schema.string.optional({ trim: true }),
    mobileNumber: schema.string.optional({ trim: true }),
    name: schema.string.optional({ trim: true }),
    type: schema.string.optional({ trim: true }),
    refereeNovioId: schema.string.optional({ trim: true }),
    cardIssuedDate: schema.string.optional({ trim: true }),
    lender: schema.string.optional({ trim: true }),
    fdAmount: schema.string.optional({ trim: true }),
    campaignName: schema.string.optional({ trim: true }),
    paymentAmount: schema.string.optional({ trim: true }),
    paymentStatus: schema.string.optional({ trim: true }),
    paymentDate: schema.string.optional({ trim: true }),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    response: schema.string.optional(),
    utr: schema.string.optional(),
    remarks: schema.string.optional({ trim: true }),
    comment: schema.string.optional({ trim: true }),
    credilioLeadId: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
