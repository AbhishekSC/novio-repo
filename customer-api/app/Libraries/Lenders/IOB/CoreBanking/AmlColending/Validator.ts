import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    requestUuid: schema.string({ trim: true }, [rules.maxLength(16)]),
    channelId: schema.string({ trim: true }, [rules.maxLength(3), rules.minLength(3)]),
    requestId: schema.string({ trim: true }),
    userId: schema.string({ trim: true }, [rules.minLength(5), rules.maxLength(10)]),
    customerName: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(50)]),
    country: schema.string({ trim: true }, [rules.maxLength(2), rules.minLength(2)]),
    customerDob: schema.string({ trim: true }, [rules.maxLength(10), rules.minLength(10)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'requestUuid.required': 'Request UUID is required',
    'requestUuid.maxLength': 'Request UUID must be exactly 36 characters',
    'requestUuid.minLength': 'Request UUID must be exactly 36 characters',
    'channelId.required': 'Channel ID is required',
    'channelId.maxLength': 'Channel ID must be exactly 3 characters',
    'channelId.minLength': 'Channel ID must be exactly 3 characters',
    'requestId.required': 'Request ID is required',
    'requestId.maxLength': 'Request ID must be exactly 36 characters',
    'requestId.minLength': 'Request ID must be exactly 36 characters',
    'userId.required': 'User ID is required',
    'userId.minLength': 'User ID must be at least 5 characters',
    'userId.maxLength': 'User ID must not exceed 10 characters',
    'customerName.required': 'Customer name is required',
    'customerName.minLength': 'Customer name must be at least 1 character',
    'customerName.maxLength': 'Customer name must not exceed 50 characters',
    'country.required': 'Country is required',
    'country.maxLength': 'Country must be exactly 2 characters (ISO code)',
    'country.minLength': 'Country must be exactly 2 characters (ISO code)',
    'customerDob.required': 'Customer date of birth is required',
    'customerDob.maxLength': 'Customer DOB must be in DD/MM/YYYY format (10 characters)',
    'customerDob.minLength': 'Customer DOB must be in DD/MM/YYYY format (10 characters)',
  };
}
