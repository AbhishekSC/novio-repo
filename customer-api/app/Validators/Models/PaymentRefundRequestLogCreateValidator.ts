import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { PaymentRefundStatusEnum } from 'App/Models/PaymentRefundRequestLog';
import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentRefundRequestLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    bookingTransactionId: schema.number(),
    transactionId: schema.number(),
    refundReference: schema.string({ trim: true }),
    requestedAmount: schema.number([rules.unsigned()]),
    paymentGatewayRefundId: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    status: schema.enum(Object.values(PaymentRefundStatusEnum)),
    requestInitiatedAt: schema.date.optional(),
    apiCalledAt: schema.date.optional(),
    webhookReceivedAt: schema.date.optional(),
    meta: schema.object.nullableAndOptional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
    retryCount: schema.number.optional([rules.unsigned(), rules.range(0, 10)]),
    paymentGateway: schema.enum(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'bookingTransactionId.required': 'Booking transaction id is required',
    'transactionId.required': 'Transaction id is required',
    'refundReference.required': 'Refund reference is required',
    'requestedAmount.required': 'Requested amount is required',
    'requestedAmount.unsigned': 'Requested amount must be a positive number',
    'paymentGatewayRefundId.maxLength': 'Refund airpay id cannot exceed {{ options.maxLength }} characters',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
    'retryCount.unsigned': 'Retry count must be a positive number',
    'retryCount.range': 'Retry count must be between {{ options.start }} and {{ options.stop }}',
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
