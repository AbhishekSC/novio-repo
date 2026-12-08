import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DeviceIntegrityCheckUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceId: schema.string.optional({ trim: true }, [rules.maxLength(150)]),
    deviceDetails: schema.object.optional().anyMembers(),
    integrityToken: schema.string.optional({ trim: true }),
    integrityCheckResponse: schema.object.optional().anyMembers(),
    integrityCheckDateTime: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceId.maxLength': 'Device id can be max {{ options.maxLength }} characters long',
  };
}
