import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    aadhaarNo: schema.string({ trim: true }, [rules.regex(/^\d{12}$/), rules.minLength(12), rules.maxLength(12)]),
    transactionId: schema.string({ trim: true }, [rules.maxLength(100)]),
    userId: schema.string({ trim: true }, [rules.maxLength(100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'aadhaarNo.required': 'Aadhaar number is required',
    'aadhaarNo.regex': 'Aadhaar number must be 12 digits',
    'aadhaarNo.minLength': 'Aadhaar number must be 12 digits',
    'aadhaarNo.maxLength': 'Aadhaar number must be 12 digits',
    'txn.required': 'Transaction ID is required',
    'userId.required': 'User ID is required',
  };
}
