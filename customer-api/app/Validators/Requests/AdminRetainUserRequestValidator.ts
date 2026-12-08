import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { RetentionChannelEnum } from 'Contracts/enums/Admin';

export default class AdminRetainUserRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    retentionChannel: schema.enum(Object.values(RetentionChannelEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'retentionChannel.required': 'Retention channel is required',
    'retentionChannel.enum': 'Enter a valid Retention channel.',
  };
}
