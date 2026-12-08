import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class YesbankSimBindingRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceId: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceId.required': 'Device ID is required',
  };
}
