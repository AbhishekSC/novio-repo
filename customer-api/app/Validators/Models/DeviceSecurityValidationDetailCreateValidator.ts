import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AppPlatform } from 'Contracts/enums/Core';

export default class DeviceSecurityValidationDetailCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceId: schema.string({ trim: true }, [rules.maxLength(150)]),
    deviceDetails: schema.object.optional().anyMembers(),
    ipAddress: schema.string.optional({ trim: true }, [rules.ip()]),
    headers: schema.object.optional().anyMembers(),
    platform: schema.enum.optional(Object.values(AppPlatform)),
    securityParameters: schema.object().anyMembers(),
    integrityToken: schema.string.optional({ trim: true }),
    deviceIntegrityCheckResponse: schema.object.optional().anyMembers(),
    isBlocked: schema.boolean.optional(),
    isWarned: schema.boolean.optional(),
    response: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceId.required': 'Device id is required',
    'deviceId.maxLength': 'Device id can be max {{ options.maxLength }} characters long',
    'platform.enum': 'Enter a valid platform',
    'securityParameters.required': 'Security parameters are required',
    'ipAddress.ip': 'Enter a valid ip address',
  };
}
