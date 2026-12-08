import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    refundId: schema.string(),
    paymentId: schema.string(),
    status: schema.string(),
    refundAmount: schema.number(),
    cashRefunded: schema.number(),
    coinsRefunded: schema.number(),
    coinsRefundedValue: schema.number(),
    refundGateway: schema.enum(Object.values(PaymentGatewayEnum)),
    isPartialRefund: schema.boolean(),
    createdAt: schema.string(),
    refundedAt: schema.string.optional(),
    completedAt: schema.string.optional(),
    metadata: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'refundId.required': 'Refund ID is required',
    'paymentId.required': 'Payment ID is required',
    'status.required': 'Status is required',
    'refundAmount.required': 'Refund amount is required',
    'refundAmount.number': 'Refund amount must be a number',
    'cashRefunded.required': 'Cash refunded is required',
    'cashRefunded.number': 'Cash refunded must be a number',
    'coinsRefunded.required': 'Coins refunded is required',
    'coinsRefunded.number': 'Coins refunded must be a number',
    'coinsRefundedValue.required': 'Coins refunded value is required',
    'coinsRefundedValue.number': 'Coins refunded value must be a number',
    'refundGateway.required': 'Refund gateway is required',
    'refundGateway.enum': 'Refund gateway must be a valid value',
    'isPartialRefund.required': 'Is partial refund is required',
    'isPartialRefund.boolean': 'Is partial refund must be a boolean',
    'createdAt.required': 'Created at is required',
  };
}
