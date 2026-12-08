import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { PaymentChannel, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from '../../../contracts/enums/OnArrival';

export default class PaymentTransactionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    transactionStatus: schema.enum.optional(Object.values(PaymentTransactionStatusEnum)),
    amount: schema.number.optional(),
    isRefunded: schema.boolean.optional(),
    wasSuccess: schema.boolean.optional(),
    modeOfPayment: schema.enum.optional(Object.values(PaymentChannel)),
    bookingTransactionId: schema.number.optional(),
    meta: schema.object.nullableAndOptional().anyMembers(),
    paymentGateway: schema.enum.optional(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'transactionStatus.enum': 'Enter a valid Transaction Status',
    'modeOfPayment.enum': 'Enter a valid mode of payment',
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
