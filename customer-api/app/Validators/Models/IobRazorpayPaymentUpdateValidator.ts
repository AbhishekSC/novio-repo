import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayPaymentStatusEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayPaymentUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    iobRazorpayOrderId: schema.number.optional([rules.unsigned()]),
    paymentId: schema.string.optional({ trim: true }),
    amount: schema.number.optional([rules.unsigned()]),
    status: schema.enum.optional(Object.values(RazorpayPaymentStatusEnum)),
    isSignatureVerified: schema.boolean.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'iobRazorpayOrderId.unsigned': 'IOB Razorpay Order ID must be a positive number',
    'amount.unsigned': 'Amount must be a positive number',
    'status.enum': 'Enter a valid payment status',
  };
}
