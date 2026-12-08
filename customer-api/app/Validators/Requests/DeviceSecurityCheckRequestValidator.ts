import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AppPlatform } from 'Contracts/enums/Core';

export default class DeviceSecurityCheckRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceDetails: schema.object().members({
      // This schema will validate only the required fields (deviceId, platform).
      // Any additional fields sent inside `deviceDetails` will still be accepted,
      deviceId: schema.string({ trim: true }, [rules.maxLength(50)]),
      platform: schema.enum(Object.values(AppPlatform)),
    }),
    securityParameters: schema.object().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceDetails.deviceId.required': 'Device id is required',
    'deviceDetails.platform.required': 'Device Platform is required',
    'securityParameters.required': 'Security Parameters are required',
  };
}
