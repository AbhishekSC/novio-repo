import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string({ trim: true }),
    stan: schema.string({ trim: true }),
    rrn: schema.string({ trim: true }),
    transactionId: schema.string({ trim: true }),
    otp: schema.string({ trim: true }, [rules.minLength(4), rules.maxLength(6)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'PAN is required',
    'stan.required': 'STAN is required',
    'rrn.required': 'RRN is required',
    'transactionId.required': 'Transaction ID is required',
    'otp.required': 'OTP is required',
    'otp.minLength': 'OTP must be at least 4 digits',
    'otp.maxLength': 'OTP must be at most 6 digits',
  };
}
