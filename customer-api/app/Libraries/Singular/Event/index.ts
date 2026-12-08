import Base from '../Base';
import Validator from './Validator';

export type EventRequestDataType = {
  eventName: string;
  platform?: string;
  bundleId: string;
  iosVendorId?: string;
  androidAdvId?: string;
  androidSetId?: string;
  androidId?: string;
  webDeviceId?: string;
  version?: string;
  eventData: Record<string, unknown>;
  globalProperties?: Record<string, unknown>;
  customUserId?: string;
  customerType?: string;
  deeplinkType?: string;
  yesEligible?: boolean;
  sbmEligible?: boolean;
  appliedForYesBank?: boolean;
};

type EventApiRequestDataType = {
  n: string;
  p: string;
  i: string;
  ip: string;
  idfa: string;
  idfv: string;
  aifa: string;
  asid: string;
  sdid: string;
  andi: string;
  ve: string;
  e: Record<string, unknown>;
  global_properties: Record<string, unknown>;
  custom_user_id: string;
  customer_type: string;
  sbm_eligible: boolean;
  yes_eligible: boolean;
  deeplink_type: string;
  applied_for_yes_bank: boolean;
};

export type EventResponseDataType = {
  status: string;
};

type EventApiResponseDataType = {
  status: string;
};

export default class Event extends Base<
  EventRequestDataType,
  EventApiRequestDataType,
  EventApiResponseDataType,
  EventResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof EventRequestDataType, keyof EventApiRequestDataType> {
    return {
      eventName: 'n',
      platform: 'p',
      bundleId: 'i',
      iosVendorId: 'idfv',
      androidAdvId: 'aifa',
      androidSetId: 'asid',
      androidId: 'andi',
      webDeviceId: 'sdid',
      version: 've',
      eventData: 'e',
      globalProperties: 'global_properties',
      customUserId: 'custom_user_id',
      customerType: 'customer_type',
      deeplinkType: 'deeplink_type',
      yesEligible: 'yes_eligible',
      sbmEligible: 'sbm_eligible',
      appliedForYesBank: 'applied_for_yes_bank',
    };
  }

  public processRequestBeforeQuery(data: Partial<Record<string, unknown>>): Record<string, unknown> {
    return {
      ...data,
      e: JSON.stringify(data.e),
      use_ip: true,
      a: this.apiKey,
      global_properties: JSON.stringify(data.global_properties),
    };
  }

  public responseKeyMap(): Record<keyof EventApiResponseDataType, keyof EventResponseDataType> {
    return {
      status: 'status',
    };
  }

  public get serviceEndpoint(): string {
    return 'v1/evt';
  }
}
