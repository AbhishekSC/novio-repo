import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export default class IobSelectFdAmountRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fdAmount: schema.number([rules.unsigned(), rules.range(2500, 100000)]),
    merchantType: schema.enum.optional(Object.values(RazorpayMidSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'fdAmount.required': 'FD amount is required',
    'fdAmount.number': 'FD amount must be a valid number',
    'fdAmount.unsigned': 'FD amount must be a positive number',
    'fdAmount.range': 'FD amount must be between ₹2,500 and ₹1,00,000',
    'merchantType.enum': 'Invalid merchant type',
  };
}
