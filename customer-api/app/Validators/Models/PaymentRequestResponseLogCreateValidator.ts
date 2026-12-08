import { schema, rules } from '@ioc:Adonis/Core/Validator';

import { AirpayStepEnum } from 'App/Libraries/Airpay/contracts';
import { PayuStepEnum } from 'App/Libraries/Payu/contracts';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: PaymentRequestResponseLog.table, column: 'id' })]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    transactionId: schema.number.optional([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
    step: schema.enum([...Object.values(AirpayStepEnum), ...Object.values(PayuStepEnum)]),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    paymentGateway: schema.enum(Object.values(PaymentGatewayEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'transactionId.required': 'Transaction Id is required',
    'step.required': 'Step id is required',
    'paymentGateway.enum': 'Enter a valid payment gateway',
  };
}
