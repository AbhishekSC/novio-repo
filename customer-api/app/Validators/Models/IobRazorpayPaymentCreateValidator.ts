import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayPaymentStatusEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayPaymentCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    iobRazorpayOrderId: schema.number([rules.unsigned()]),
    paymentId: schema.string({ trim: true }),
    amount: schema.number([rules.unsigned()]),
    status: schema.enum.optional(Object.values(RazorpayPaymentStatusEnum)),
    isSignatureVerified: schema.boolean.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'iobRazorpayOrderId.required': 'IOB Razorpay Order ID is required',
    'iobRazorpayOrderId.unsigned': 'IOB Razorpay Order ID must be a positive number',
    'paymentId.required': 'Payment ID is required',
    'amount.required': 'Amount is required',
    'amount.unsigned': 'Amount must be a positive number',
    'status.enum': 'Enter a valid payment status',
  };
}
