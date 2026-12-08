import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayRefundStatusEnum } from 'Contracts/enums/Razorpay';

export default class IobRazorpayRefundUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    iobRazorpayPaymentId: schema.number.optional(),
    iobRazorpayOrderId: schema.number.optional(),
    refundId: schema.string.optional({ trim: true }),
    amount: schema.number.optional([rules.unsigned()]),
    status: schema.enum.optional(Object.values(RazorpayRefundStatusEnum)),
    reason: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    retryCount: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'amount.unsigned': 'Refund amount must be a positive number',
    'status.enum': 'Enter a valid refund status',
    'reason.maxLength': 'Reason must not exceed 255 characters',
  };
}
