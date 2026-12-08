import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    paymentId: schema.string(),
    orderId: schema.string(),
    amountInCash: schema.number(),
    amountInCoins: schema.number(),
    totalAmount: schema.number(),
    coinRedeemed: schema.number(),
    status: schema.string(),
    paymentGateway: schema.enum(Object.values(PaymentGatewayEnum)),
    paymentMode: schema.string.optional(),
    userId: schema.string(),
    currency: schema.string(),
    payedAt: schema.string.optional(),
    createdAt: schema.string(),
    gatewayResponseCode: schema.string.optional(),
    utr: schema.string(),
    rrn: schema.string.optional(),
    metadata: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'paymentId.required': 'Payment ID is required',
    'orderId.required': 'Order ID is required',
    'amountInCash.required': 'Amount in cash is required',
    'amountInCash.number': 'Amount in cash must be a number',
    'amountInCoins.required': 'Amount in coins is required',
    'amountInCoins.number': 'Amount in coins must be a number',
    'totalAmount.required': 'Total amount is required',
    'totalAmount.number': 'Total amount must be a number',
    'coinRedeemed.required': 'Coin redeemed is required',
    'coinRedeemed.number': 'Coin redeemed must be a number',
    'status.required': 'Status is required',
    'paymentGateway.required': 'Payment gateway is required',
    'paymentGateway.enum': 'Payment gateway must be a valid value',
    'userId.required': 'User ID is required',
    'currency.required': 'Currency is required',
    'createdAt.required': 'Created at is required',
    'utr.required': 'UTR is required',
  };
}
