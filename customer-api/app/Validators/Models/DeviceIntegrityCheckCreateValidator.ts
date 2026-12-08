import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DeviceIntegrityCheckCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceId: schema.string({ trim: true }, [rules.maxLength(150)]),
    deviceDetails: schema.object.optional().anyMembers(),
    integrityToken: schema.string({ trim: true }),
    integrityCheckResponse: schema.object().anyMembers(),
    integrityCheckDateTime: schema.date(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceId.required': 'Device id is required',
    'deviceId.maxLength': 'Device id can be max {{ options.maxLength }} characters long',
    'integrityToken.required': 'Integrity token is required',
    'integrityCheckResponse.required': 'Integrity check response is required',
    'integrityCheckDateTime.required': 'Integrity check date time is required',
  };
}
