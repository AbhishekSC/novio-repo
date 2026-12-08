import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class RewardsTransactionReprocessQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    meta: schema.object.optional().members({
      paymentTransactionStatus: schema.string.optional(),
      rewardTransactionStatus: schema.string.optional(),
      orderId: schema.string.optional(),
      isPaymentAmountRefunded: schema.boolean.optional(),
      isRewardCoinsRefunded: schema.boolean.optional(),
      voucherMaster: schema.object.optional().anyMembers(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
