import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerDeviceUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    token: schema.string.optional({ trim: true }, [rules.maxLength(250)]),
    deviceId: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    platform: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    deviceInfo: schema.object.optional().anyMembers(),
    androidId: schema.string.optional(),
    androidSetId: schema.string.optional(),
    androidAdvId: schema.string.optional(),
    appsFlyerId: schema.string.optional(),
    appInstanceId: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
