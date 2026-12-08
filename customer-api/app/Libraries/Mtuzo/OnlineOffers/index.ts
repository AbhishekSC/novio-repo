import Validator from './Validator';
import Base from '../Base';
import { MtuzoAction } from '../contract/enums';

export type OnlineOfferRequestType = {
  action: MtuzoAction;
  startId: number;
  count: number;
  cardCodes: Array<string>;
  iso?: string;
};

type OnlineOffersApiRequestType = {
  action: MtuzoAction;
  startid: number;
  count: number;
  cardcodes: Array<string>;
  iso: string;
};

export type OnlineOffersResponseType = {
  success: boolean;
  message: string;
  response: OnlineOffersDataType[];
};

type OnlineOffersApiResponseType = {
  success: boolean;
  message: string;
  response: ApiResponseDataType;
};

export type OnlineOffersDataType = {
  brandName: string;
  brandUrl: string;
  outletDistance: number;
  imageUrl: string;
  brandCode: string;
  offerCode: string;
  highlight: string;
  cardCodes: Array<string>;
  category: string;
  expiryDate: string;
};

type ApiResponseDataType = {
  brand_name: string;
  brand_url: string;
  outlet_distance: number;
  img_url: string;
  brand_code: string;
  offercode: string;
  highlight: string;
  cardcodes: Array<string>;
  category: string;
  expiry_date: string;
};

export default class OnlineOffers extends Base<
  OnlineOfferRequestType,
  OnlineOffersApiRequestType,
  OnlineOffersResponseType,
  OnlineOffersApiResponseType,
  ApiResponseDataType,
  OnlineOffersDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof OnlineOfferRequestType, keyof OnlineOffersApiRequestType> {
    return {
      action: 'action',
      startId: 'startid',
      count: 'count',
      cardCodes: 'cardcodes',
      iso: 'iso',
    };
  }

  public responseKeyMap(): Record<keyof OnlineOffersApiResponseType, keyof OnlineOffersResponseType> {
    return {
      success: 'success',
      message: 'message',
      response: 'response',
    };
  }

  public get defaultRequestData(): Partial<OnlineOfferRequestType> {
    return {
      iso: 'in',
    };
  }

  public dataResponseKeyMap(): Record<keyof ApiResponseDataType, keyof OnlineOffersDataType> {
    return {
      brand_name: 'brandName',
      brand_url: 'brandUrl',
      outlet_distance: 'outletDistance',
      img_url: 'imageUrl',
      brand_code: 'brandCode',
      offercode: 'offerCode',
      highlight: 'highlight',
      cardcodes: 'cardCodes',
      category: 'category',
      expiry_date: 'expiryDate',
    };
  }
}
