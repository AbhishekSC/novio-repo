import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayRefundSpeedEnum } from '../contracts';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    paymentId: schema.string({}, [rules.minLength(1)]),
    amount: schema.number.optional([rules.unsigned()]),
    speed: schema.enum.optional(Object.values(RazorpayRefundSpeedEnum)),
    notes: schema.object.optional().anyMembers(),
    receipt: schema.string.optional({}, [rules.maxLength(40)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'paymentId.required': 'Payment ID is required',
    'paymentId.minLength': 'Payment ID cannot be empty',
    'amount.unsigned': 'Refund amount must be a positive number',
    'speed.enum': 'Speed must be either normal or optimum',
    'receipt.maxLength': 'Receipt must not exceed 40 characters',
  };
}
