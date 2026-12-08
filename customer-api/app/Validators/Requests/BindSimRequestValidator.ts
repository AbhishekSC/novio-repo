import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class BindSimRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceInfo: schema.object().members({
      deviceId: schema.string({ trim: true }),
      simIdentifier: schema.string({ trim: true }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'deviceInfo.required': 'Device Information is required',
    'deviceInfo.deviceId.required': 'Device Id is required in Device Information',
    'deviceInfo.simIdentifier.required': 'Sim Identifier is required in Device Informtaion',
  };
}
