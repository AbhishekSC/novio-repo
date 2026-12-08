import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import {
  RazorpayMidSourceEnum,
  RazorpayOrderRefundStatusEnum,
  RazorpayOrderStatusEnum,
} from 'Contracts/enums/Razorpay';

export default class IobRazorpayOrderCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.unsigned()]),
    iobCustomerDetailId: schema.number([rules.unsigned()]),
    orderId: schema.string({ trim: true }),
    orderAmount: schema.number([rules.unsigned()]),
    orderCurrency: schema.string.optional({ trim: true }),
    orderReceipt: schema.string.optional({ trim: true }),
    orderStatus: schema.enum.optional(Object.values(RazorpayOrderStatusEnum)),
    refundStatus: schema.enum.optional(Object.values(RazorpayOrderRefundStatusEnum)),
    source: schema.enum(Object.values(RazorpayMidSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'customerId.unsigned': 'Customer ID must be a positive number',
    'iobCustomerDetailId.required': 'IOB Customer Detail ID is required',
    'iobCustomerDetailId.unsigned': 'IOB Customer Detail ID must be a positive number',
    'orderId.required': 'Order ID is required',
    'orderAmount.required': 'Order amount is required',
    'orderAmount.unsigned': 'Order amount must be a positive number',
    'orderStatus.enum': 'Enter a valid order status',
    'refundStatus.enum': 'Enter a valid refund status',
    'source.enum': 'Invalid source',
  };
}
