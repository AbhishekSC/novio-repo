import Base from '../Base';
import Validator from './Validator';

export type EventRequestDataType = {
  eventName: string;
  platform?: string;
  iosVendorId?: string;
  androidAdvId?: string;
  customerUserId?: string;
  eventValue: Record<string, unknown>;
  appsFlyerId?: string;
  eventCurrency?: string;
};

type EventApiRequestDataType = {
  eventName: string;
  p: string;
  i: string;
  ip: string;
  idfv: string;
  advertising_id: string;
  customer_user_id: string;
  eventValue: Record<string, unknown>;
  appsflyer_id: string;
  eventCurrency: string;
};

export type EventResponseDataType = {
  success: boolean;
};

type EventApiResponseDataType = {
  success: boolean;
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
      eventName: 'eventName',
      platform: 'p',
      iosVendorId: 'idfv',
      androidAdvId: 'advertising_id',
      customerUserId: 'customer_user_id',
      eventValue: 'eventValue',
      appsFlyerId: 'appsflyer_id',
      eventCurrency: 'eventCurrency',
    };
  }

  public responseKeyMap(): Record<keyof EventApiResponseDataType, keyof EventResponseDataType> {
    return {
      success: 'success',
    };
  }
}
