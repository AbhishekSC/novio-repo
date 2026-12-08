import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PaymentChannel, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentTransactionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: PaymentTransaction.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    valuePackId: schema.string.optional({ trim: true }, [
      rules.requiredWhen('productType', '=', AirpayTransactionProductTypeEnum.VALUE_PACK),
    ]),
    voucherId: schema.string.optional({ trim: true }, [
      rules.requiredWhen('productType', '=', AirpayTransactionProductTypeEnum.REWARD),
    ]),
    novioScorePlanId: schema.string.optional({ trim: true }, [
      rules.requiredWhen('productType', '=', AirpayTransactionProductTypeEnum.NOVIO_SCORE),
    ]),
    bookingTransactionId: schema.number.optional([
      rules.requiredWhen('productType', '=', AirpayTransactionProductTypeEnum.FLIGHT_BOOKING),
    ]),
    orderId: schema.string({ trim: true }),
    transactionStatus: schema.enum(Object.values(PaymentTransactionStatusEnum)),
    amount: schema.number.optional(),
    isRefunded: schema.boolean.optional(),
    modeOfPayment: schema.enum.optional(Object.values(PaymentChannel)),
    wasSuccess: schema.boolean.optional(),
    meta: schema.object.nullableAndOptional().anyMembers(),
    productType: schema.enum(Object.values(AirpayTransactionProductTypeEnum)),
    paymentGateway: schema.enum(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'valuePackId.requiredWhen': 'Value pack Id is required',
    'voucherId.requiredWhen': 'Voucher Id is required',
    'bookingTransactionId.requiredWhen': 'Booking transaction Id is required',
    'orderId.required': 'Order id is required',
    'transactionStatus.required': 'Transaction status is required',
    'transactionStatus.enum': 'Enter a valid Transaction Status',
    'productType.required': 'Product type is required',
    'ProductType.enum': 'Enter a valid Product type',
    'modeOfPayment.enum': 'Enter a valid mode of payment',
    'novioScorePlanId.requiredWhen': 'Novio score plan Id is required',
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
