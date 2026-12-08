import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    requestUuid: schema.string({ trim: true }, [rules.minLength(16), rules.maxLength(32)]),
    channelId: schema.string({ trim: true }, [rules.minLength(3), rules.maxLength(10)]),
    requestId: schema.string({ trim: true }),
    pan: schema.string({ trim: true }, [rules.minLength(10), rules.maxLength(10)]),
    userId: schema.string({ trim: true }),
    aadhaar: schema.string.optional({ trim: true }, [rules.minLength(12), rules.maxLength(12)]),
    mobileNo: schema.string.optional({ trim: true }, [rules.minLength(10), rules.maxLength(10)]),
    dob: schema.string.optional({ trim: true }), // Format: DD/MM/YYYY or YYYY-MM-DD
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'requestUuid.required': 'Request UUID is required',
    'channelId.required': 'Channel ID is required',
    'requestId.required': 'Request ID is required',
    'pan.required': 'PAN is required',
    'userId.required': 'User ID is required',
    'aadhaar.minLength': 'Aadhaar must be 12 digits',
    'aadhaar.maxLength': 'Aadhaar must be 12 digits',
    'mobileNo.minLength': 'Mobile number must be 10 digits',
    'mobileNo.maxLength': 'Mobile number must be 10 digits',
  };
}
