import { schema, rules } from '@ioc:Adonis/Core/Validator';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import Utils from 'App/Utils/Utils';

export default class ReferEarnPayoutProcessQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    referralRewardTransactionId: schema.number.optional([
      rules.exists({ table: ReferralRewardTransaction.table, column: 'id' }),
    ]),
    referEarnRowId: schema.number(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
