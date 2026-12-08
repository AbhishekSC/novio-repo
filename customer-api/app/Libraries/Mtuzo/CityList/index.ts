import Validator from './Validator';
import Base from '../Base';
import { MtuzoAction } from '../contract/enums';

export type CityListRequsetType = {
  action: MtuzoAction;
  iso?: string;
};

type CityListApiRequestType = {
  action: MtuzoAction;
  iso: string;
};

export type CityListResponseType = {
  success: boolean;
  message: string;
  response: CityListResponseDataType[];
};

type CityListApiResponseType = {
  success: boolean;
  message: string;
  response: CityListApiResponseDataType[];
};

export type CityListResponseDataType = {
  id: string;
  city: string;
  latitude: string;
  longitude: string;
  radius: string;
};

type CityListApiResponseDataType = {
  id: string;
  city: string;
  lat: string;
  lon: string;
  radius: string;
};

export default class CityList extends Base<
  CityListRequsetType,
  CityListApiRequestType,
  CityListResponseType,
  CityListApiResponseType,
  CityListApiResponseDataType,
  CityListResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CityListRequsetType, keyof CityListApiRequestType> {
    return {
      action: 'action',
      iso: 'iso',
    };
  }

  public responseKeyMap(): Record<keyof CityListApiResponseType, keyof CityListResponseType> {
    return {
      success: 'success',
      message: 'message',
      response: 'response',
    };
  }

  public get defaultRequestData(): Partial<CityListApiRequestType> {
    return {
      iso: 'in',
    };
  }

  public dataResponseKeyMap(): Record<keyof CityListApiResponseDataType, keyof CityListResponseDataType> {
    return {
      id: 'id',
      city: 'city',
      lat: 'latitude',
      lon: 'longitude',
      radius: 'radius',
    };
  }
}
