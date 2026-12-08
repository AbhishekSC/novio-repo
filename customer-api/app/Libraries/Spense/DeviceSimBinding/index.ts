import Base from '../Base';
import Validator from './Validator';
import Utils from 'App/Utils/Utils';

export type DeviceSimBindingRequestDataType = {
  phoneCountryCode?: string;
  phone: string;
  email: string;
  ip: string;
  deviceUuid: string;
};

type DeviceSimBindingApiRequestDataType = {
  phone_country_code: string;
  phone: string;
  email: string;
  ip: string;
  device_uuid: string;
};

type DeviceSimBindingApiResponseDataType = {
  message: string;
  type: string;
  code?: string;
};

export type DeviceSimBindingResponseDataType = {
  message: string;
  type: string;
  code?: string;
};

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
      phoneCountryCode: 'phone_country_code',
      phone: 'phone',
      email: 'email',
      ip: 'ip',
      deviceUuid: 'device_uuid',
    };
  }

  public responseKeyMap(): Record<keyof DeviceSimBindingApiResponseDataType, keyof DeviceSimBindingResponseDataType> {
    return {
      message: 'message',
      type: 'type',
      code: 'code',
    };
  }

  public get defaultRequestData(): Partial<DeviceSimBindingRequestDataType> {
    return {
      phoneCountryCode: '+91',
    };
  }

  public get serviceEndpoint(): string {
    return Utils.isProduction() ? '/sbm_smt_prd/api/device/sbm/bind/' : '/sbm_smt_uat/api/device/sbm/bind/';
  }
}
