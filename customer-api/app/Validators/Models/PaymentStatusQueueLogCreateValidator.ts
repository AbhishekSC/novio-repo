import { rules, schema } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentStatusQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    transactionId: schema.number([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
    status: schema.enum.optional(Object.values(PaymentTransactionStatusEnum)),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
    paymentGateway: schema.enum(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'transactionId.required': 'Transaction id is required',
    'transactionId.exists': 'Enter a valid Transaction Id',
    'status.enum': 'Enter valid status',
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
