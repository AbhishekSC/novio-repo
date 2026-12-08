import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayRefundStatusEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayRefundCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    iobRazorpayPaymentId: schema.number(),
    iobRazorpayOrderId: schema.number(),
    refundId: schema.string({ trim: true }),
    amount: schema.number([rules.unsigned()]),
    status: schema.enum.optional(Object.values(RazorpayRefundStatusEnum)),
    reason: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    retryCount: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'iobRazorpayPaymentId.required': 'IOB Razorpay Payment ID is required',
    'iobRazorpayOrderId.required': 'IOB Razorpay Order ID is required',
    'refundId.required': 'Refund ID is required',
    'amount.required': 'Refund amount is required',
    'amount.unsigned': 'Refund amount must be a positive number',
    'status.enum': 'Enter a valid refund status',
    'reason.maxLength': 'Reason must not exceed 255 characters',
  };
}
