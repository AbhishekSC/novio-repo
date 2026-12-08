import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    requestReference: schema.string({ trim: true }, [rules.maxLength(12)]),
    txn: schema.string({ trim: true }, [rules.maxLength(100)]),
    userId: schema.string({ trim: true }, [rules.maxLength(100)]),
    referenceType: schema.string({ trim: true }, [rules.maxLength(50)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'requestReference.required': 'Request reference is required',
    'requestReference.maxLength': 'Request reference must not exceed 12 characters',
    'txn.required': 'Transaction ID is required',
    'userId.required': 'User ID is required',
    'referenceType.required': 'Reference type is required',
  };
}
