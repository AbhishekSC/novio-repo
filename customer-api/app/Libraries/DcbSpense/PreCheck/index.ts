import Base from '../Base';
import Validator from './Validator';

export type PreCheckRequestDataType = {
  flow?: string;
  program?: string;
  module?: string;
  device?: Partial<{
    device_uuid: string;
    phone_country_code: string;
    phone: string;
    email: string;
    ip: string;
    manufacturer: string;
    model: string;
    os: string;
    app_version: string;
    os_version: string;
  }>;
  phone: {
    phone: string;
    validated_at: string;
  };
  email?: Partial<{
    email: string;
    validated_at: string;
  }>;
  pan?: Partial<{
    pan: string;
    dob: string;
    name: string;
  }>;
  communicationAddress?: Partial<{
    address: string;
    locality: string;
    landmark: string;
    vtc: string;
    district: string;
    state: string;
    country: string;
    pincode: number;
    source: string;
  }>;
  consent?: Partial<{
    name: string;
    value: boolean;
    type: string;
    timestamp: string;
    ip_address: string;
    device_uuid: string;
    expiry: string;
  }>[];
};

type PreCheckApiRequestDataType = {
  flow: string;
  program: string;
  module: string;
  device: {
    device_uuid: string;
    phone_country_code: string;
    phone: string;
    email: string;
    ip: string;
    manufacturer: string;
    model: string;
    os: string;
    app_version: string;
    os_version: string;
  };
  phone: {
    phone: string;
    validated_at: string;
  };
  email: {
    email: string;
    validated_at: string;
  };
  pan: {
    pan: string;
    dob: string;
    name: string;
  };
  communication_address: Partial<{
    address: string;
    locality: string;
    landmark: string;
    vtc: string;
    district: string;
    state: string;
    country: string;
    pincode: number;
    source: string;
  }>;
  consent: Partial<{
    name: string;
    value: boolean;
    type: string;
    timestamp: string;
    ip_address: string;
    device_uuid: string;
    expiry: string;
  }>[];
};
export type PreCheckResponseType = Partial<{
  type: string;
  message: string;
  prospectId: string;
  code: string;
  encrypted: string;
}>;

type PreCheckApiResponseType = Partial<{
  type: string;
  message: string;
  prospect_id: string;
  code: string;
  encrypted: string;
}>;

export default class DcbPreCheck extends Base<
  PreCheckRequestDataType,
  PreCheckApiRequestDataType,
  PreCheckApiResponseType,
  PreCheckResponseType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof PreCheckRequestDataType, keyof PreCheckApiRequestDataType> {
    return {
      flow: 'flow',
      pan: 'pan',
      email: 'email',
      phone: 'phone',
      device: 'device',
      module: 'module',
      program: 'program',
      consent: 'consent',
      communicationAddress: 'communication_address',
    };
  }

  public responseKeyMap(): Record<keyof PreCheckApiResponseType, keyof PreCheckResponseType> {
    return {
      type: 'type',
      message: 'message',
      prospect_id: 'prospectId',
      code: 'code',
      encrypted: 'encrypted',
    };
  }

  public get serviceEndpoint(): string {
    return 's2s/api/banking/dcb/onboarding/precheck';
  }

  public get defaultRequestData(): Partial<PreCheckRequestDataType> {
    return {
      flow: 'SC_FD',
      program: 'CRE',
      module: '/banking/dcb/credit_card/CRE',
    };
  }
}
