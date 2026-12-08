import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import {
  RazorpayMidSourceEnum,
  RazorpayOrderRefundStatusEnum,
  RazorpayOrderStatusEnum,
} from 'Contracts/enums/Razorpay';

export default class IobRazorpayOrderUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.unsigned()]),
    iobCustomerDetailId: schema.number.optional([rules.unsigned()]),
    orderId: schema.string.optional({ trim: true }),
    orderAmount: schema.number.optional([rules.unsigned()]),
    orderCurrency: schema.string.optional({ trim: true }),
    orderReceipt: schema.string.optional({ trim: true }),
    orderStatus: schema.enum.optional(Object.values(RazorpayOrderStatusEnum)),
    refundStatus: schema.enum.optional(Object.values(RazorpayOrderRefundStatusEnum)),
    source: schema.enum.optional(Object.values(RazorpayMidSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'orderStatus.enum': 'Enter a valid order status',
    'refundStatus.enum': 'Enter a valid refund status',
    'source.enum': 'Invalid source',
  };
}
