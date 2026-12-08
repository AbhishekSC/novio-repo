import Validator from './Validator';
import Base from '../Base';
import { MtuzoAction } from '../contract/enums';

export type OfflineOfferDetailRequestType = {
  action: MtuzoAction;
  latitude: string;
  longitude: string;
  offerCode: string;
  outletCode: string;
  iso?: string;
};

type OfflineOfferDetailApiRequestType = {
  action: MtuzoAction;
  user_latitude: string;
  user_longitude: string;
  offer_code: string;
  outlet_code: string;
  iso: string;
};

export type OfflineResponeType = {
  success: boolean;
  message: string;
  response: NearbyDealDetailsDataType;
};

type OfflineApiResponeType = {
  success: boolean;
  message: string;
  response: ApiResponseDataType[];
};

export type NearbyDealDetailsDataType = {
  brandName: string;
  outletAddress: string;
  expiryDate: string;
  validOnDesc: string;
  outletDistance: number;
  termsAndCondition: string;
  offerDescription: string;
  termsAndConditionsUrl: string;
  imageUrl: string;
  latitude: string;
  longitude: string;
  offerData: Record<string, unknown>;
  comments: string;
  minSpend: string;
  maxSpend: string;
  maxDiscount: string;
  percentDiscount: string;
  fixedDiscountAmount: string;
};

type ApiResponseDataType = {
  outlet_name: string;
  outlet_address: string;
  expiry_date: string;
  valid_on_desc: string;
  outlet_distance: number;
  tnc: string;
  offer_description: string;
  tnc_url: string;
  img_url: string;
  outlet_latitude: number;
  outlet_longitude: number;
  offer_data: Record<string, unknown>;
  comments: string;
  min_spend: string;
  max_spend: string;
  max_discount: string;
  percent_discount: string;
  fixed_discount_amount: string;
};

export default class OfflineOfferDetail extends Base<
  OfflineOfferDetailRequestType,
  OfflineOfferDetailApiRequestType,
  OfflineResponeType,
  OfflineApiResponeType,
  ApiResponseDataType,
  NearbyDealDetailsDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof OfflineOfferDetailRequestType, keyof OfflineOfferDetailApiRequestType> {
    return {
      action: 'action',
      latitude: 'user_latitude',
      longitude: 'user_longitude',
      offerCode: 'offer_code',
      outletCode: 'outlet_code',
      iso: 'iso',
    };
  }

  public responseKeyMap(): Record<keyof OfflineApiResponeType, keyof OfflineResponeType> {
    return {
      success: 'success',
      message: 'message',
      response: 'response',
    };
  }

  public get defaultRequestData(): Partial<OfflineOfferDetailRequestType> {
    return {
      iso: 'in',
    };
  }

  public dataResponseKeyMap(): Record<keyof ApiResponseDataType, keyof NearbyDealDetailsDataType> {
    return {
      outlet_name: 'brandName',
      outlet_address: 'outletAddress',
      expiry_date: 'expiryDate',
      valid_on_desc: 'validOnDesc',
      outlet_distance: 'outletDistance',
      tnc: 'termsAndCondition',
      offer_description: 'offerDescription',
      tnc_url: 'termsAndConditionsUrl',
      img_url: 'imageUrl',
      outlet_latitude: 'latitude',
      outlet_longitude: 'longitude',
      offer_data: 'offerData',
      comments: 'comments',
      min_spend: 'minSpend',
      max_spend: 'maxSpend',
      max_discount: 'maxDiscount',
      percent_discount: 'percentDiscount',
      fixed_discount_amount: 'fixedDiscountAmount',
    };
  }
}
