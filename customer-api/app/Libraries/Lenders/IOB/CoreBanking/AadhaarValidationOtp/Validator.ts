import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string({ trim: true }),
    stan: schema.string({ trim: true }),
    rrn: schema.string({ trim: true }),
    transactionId: schema.string({ trim: true }),
    type: schema.string({ trim: true }),
    channel: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'PAN is required',
    'stan.required': 'STAN is required',
    'rrn.required': 'RRN is required',
    'aadhaarNumber.required': 'Aadhaar number is required',
    'aadhaarNumber.minLength': 'Aadhaar number must be 12 digits',
    'aadhaarNumber.maxLength': 'Aadhaar number must be 12 digits',
    'transactionId.required': 'Transaction ID is required',
  };
}
