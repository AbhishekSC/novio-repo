import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class RewardsTransactionReprocessQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional(),
    customerId: schema.number(),
    voucherId: schema.string(),
    transactionId: schema.number(),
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

  public messages = {
    'customerId.required': 'Customer id is required',
    'transactionId.required': 'Transaction id is required',
    'voucherId.required': 'Voucher id is required',
  };
}
