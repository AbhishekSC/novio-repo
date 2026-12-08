import Base from '../Base';
import Validator from './Validator';

export type DeviceSimBindingRequestDataType = {
  prospectId: string;
  phone: string;
  email: string;
  ip: string;
  deviceUuid: string;
  phoneCountryCode?: string;
  manufacturer?: string;
  model: string;
  appVersion?: string;
  osVersion?: string;
};

type DeviceSimBindingApiRequestDataType = {
  prospect_id: string;
  phone_country_code?: string;
  phone: string;
  email: string;
  ip: string;
  manufacturer: string;
  model: string;
  device_uuid: string;
  os: string;
  app_version: string;
  os_version: string;
};

type DeviceSimBindingApiResponseDataType = Partial<{
  message: string;
  type: string;
  code?: string;
  encrypted: string;
}>;

export type DeviceSimBindingResponseDataType = Partial<{
  message: string;
  type: string;
  code: string;
  encrypted: string;
}>;

export default class DeviceSimBindingService extends Base<
  DeviceSimBindingRequestDataType,
  DeviceSimBindingApiRequestDataType,
  DeviceSimBindingApiResponseDataType,
  DeviceSimBindingResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof DeviceSimBindingRequestDataType, keyof DeviceSimBindingApiRequestDataType> {
    return {
      prospectId: 'prospect_id',
      phone: 'phone',
      email: 'email',
      ip: 'ip',
      deviceUuid: 'device_uuid',
      phoneCountryCode: 'phone_country_code',
      manufacturer: 'manufacturer',
      model: 'model',
      appVersion: 'app_version',
      osVersion: 'os_version',
    };
  }

  public responseKeyMap(): Record<keyof DeviceSimBindingApiResponseDataType, keyof DeviceSimBindingResponseDataType> {
    return {
      message: 'message',
      type: 'type',
      code: 'code',
      encrypted: 'encrypted',
    };
  }

  public get defaultRequestData(): Partial<DeviceSimBindingRequestDataType> {
    return {
      phoneCountryCode: '+91',
    };
  }

  public get serviceEndpoint(): string {
    return 's2s/api/device/dcb/bind';
  }
}
