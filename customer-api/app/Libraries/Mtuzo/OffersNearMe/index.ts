import Validator from './Validator';
import Base from '../Base';
import { MtuzoAction } from '../contract/enums';

export type OffersNearMeRequestType = {
  action: MtuzoAction;
  latitude: string;
  longitude: string;
  startId: number;
  count: number;
  cardCodes: Array<string>;
  iso?: string;
};

type OfferNearMeApiRequestType = {
  action: MtuzoAction;
  user_latitude: string;
  user_longitude: string;
  startid: number;
  count: number;
  cardcodes: Array<string>;
  iso: string;
};

export type OffersNearMeResponseType = {
  success: boolean;
  message: string;
  response: OffersNearMeResponseDataType[];
};

type OffersNearMeApiResponseType = {
  success: boolean;
  message: string;
  response: ApiResponseDataType[];
};

type ApiResponseDataType = {
  outlet_name: string;
  outlet_code: string;
  cardcodes: string[];
  img_url: string;
  offer_code: string;
  highlight: string;
  expiry_date: string;
  outlet_distance: number;
  category: string;
};

export type OffersNearMeResponseDataType = {
  brandName: string;
  outletCode: string;
  cardCodes: string[];
  imageUrl: string;
  offerCode: string;
  highlight: string;
  expiryDate: string;
  outletDistance: number;
  category: string;
};

export default class OffersNearMe extends Base<
  OffersNearMeRequestType,
  OfferNearMeApiRequestType,
  OffersNearMeResponseType,
  OffersNearMeApiResponseType,
  ApiResponseDataType,
  OffersNearMeResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof OffersNearMeRequestType, keyof OfferNearMeApiRequestType> {
    return {
      action: 'action',
      latitude: 'user_latitude',
      longitude: 'user_longitude',
      startId: 'startid',
      count: 'count',
      cardCodes: 'cardcodes',
      iso: 'iso',
    };
  }

  public responseKeyMap(): Record<keyof OffersNearMeApiResponseType, keyof OffersNearMeResponseType> {
    return {
      success: 'success',
      message: 'message',
      response: 'response',
    };
  }

  public dataResponseKeyMap(): Record<keyof ApiResponseDataType, keyof OffersNearMeResponseDataType> {
    return {
      outlet_name: 'brandName',
      outlet_code: 'outletCode',
      cardcodes: 'cardCodes',
      img_url: 'imageUrl',
      offer_code: 'offerCode',
      highlight: 'highlight',
      expiry_date: 'expiryDate',
      outlet_distance: 'outletDistance',
      category: 'category',
    };
  }

  public get defaultRequestData(): Partial<OffersNearMeRequestType> {
    return {
      iso: 'in',
    };
  }
}
