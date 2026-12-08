import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    requestUuid: schema.string({ trim: true }, [rules.maxLength(16), rules.minLength(16)]),
    channelId: schema.string({ trim: true }, [rules.maxLength(3), rules.minLength(3)]),
    requestId: schema.string({ trim: true }, [rules.maxLength(50)]),
    userId: schema.string({ trim: true }, [rules.maxLength(10)]),
    customerId: schema.string({ trim: true }, [rules.maxLength(15)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'requestUuid.required': 'Request UUID is required',
    'requestUuid.maxLength': 'Request UUID cannot exceed {{ options.maxLength }} characters',
    'requestUuid.minLength': 'Request UUID must be at least {{ options.minLength }} characters',
    'channelId.required': 'Channel ID is required',
    'channelId.maxLength': 'Channel ID cannot exceed {{ options.maxLength }} characters',
    'channelId.minLength': 'Channel ID must be at least {{ options.minLength }} characters',
    'requestId.required': 'Request ID is required',
    'requestId.maxLength': 'Request ID cannot exceed {{ options.maxLength }} characters',
    'userId.required': 'User ID is required',
    'userId.maxLength': 'User ID cannot exceed {{ options.maxLength }} characters',
    'customerId.required': 'Customer ID is required',
    'customerId.maxLength': 'Customer ID cannot exceed {{ options.maxLength }} characters',
  };
}
