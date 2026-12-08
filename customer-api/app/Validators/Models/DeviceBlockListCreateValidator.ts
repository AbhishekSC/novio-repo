import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DeviceBlockListCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceId: schema.string({ trim: true }, [rules.maxLength(150)]),
    deviceDetails: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceId.required': 'Device id is required',
    'deviceId.maxLength': 'Device id can be max {{ options.maxLength }} characters long',
  };
}
