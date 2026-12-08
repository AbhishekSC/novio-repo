import Validator from './Validator';
import Base from '../Base';
import { MtuzoAction } from '../contract/enums';

export type OnlineOfferDetailRequestType = {
  action: MtuzoAction;
  offerCode: string;
  brandCode: string;
  iso?: string;
};

type OnlineOfferDetailApiRequestType = {
  action: MtuzoAction;
  offer_code: string;
  brand_code: string;
  iso: string;
};

export type OnlineOfferDetailResponseType = {
  success: boolean;
  message: string;
  response: OnlineDealDetailsDataType;
};

type OnlineOfferDetailApiResponseType = {
  success: boolean;
  message: string;
  response: ApiResponseDataType[];
};

export type OnlineDealDetailsDataType = {
  brandName: string;
  imageUrl: string;
  brandUrl: string;
  offerUrl: string;
  coupon: string;
  highlight: string;
  expiryDate: string;
  termsAndCondition: string;
  offerDescription: string;
  termsAndConditionsUrl: string;
  validOnDesc: string;
  offerData: Record<string, unknown>;
  comments: string;
  minSpend: string;
  maxSpend: string;
  maxDiscount: string;
  percentDiscount: string;
  fixedDiscountAmount: string;
  offerType: string;
};

type ApiResponseDataType = {
  brand_name: string;
  img_url: string;
  brand_url: string;
  offer_url: string;
  coupon: string;
  highlight: string;
  expiry_date: string;
  tnc: string;
  offer_description: string;
  tnc_url: string;
  valid_on_desc: string;
  offer_data: Record<string, unknown>;
  comments: string;
  min_spend: string;
  max_spend: string;
  max_discount: string;
  percent_discount: string;
  fixed_discount_amount: string;
  offer_type: string;
};

export default class OnlineOfferDetail extends Base<
  OnlineOfferDetailRequestType,
  OnlineOfferDetailApiRequestType,
  OnlineOfferDetailResponseType,
  OnlineOfferDetailApiResponseType,
  ApiResponseDataType,
  OnlineDealDetailsDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof OnlineOfferDetailRequestType, keyof OnlineOfferDetailApiRequestType> {
    return {
      action: 'action',
      offerCode: 'offer_code',
      brandCode: 'brand_code',
      iso: 'iso',
    };
  }

  public responseKeyMap(): Record<keyof OnlineOfferDetailApiResponseType, keyof OnlineOfferDetailResponseType> {
    return {
      success: 'success',
      message: 'message',
      response: 'response',
    };
  }

  public get defaultRequestData(): Partial<OnlineOfferDetailRequestType> {
    return {
      iso: 'in',
    };
  }

  public dataResponseKeyMap(): Record<keyof ApiResponseDataType, keyof OnlineDealDetailsDataType> {
    return {
      brand_name: 'brandName',
      img_url: 'imageUrl',
      brand_url: 'brandUrl',
      offer_url: 'offerUrl',
      coupon: 'coupon',
      highlight: 'highlight',
      expiry_date: 'expiryDate',
      tnc: 'termsAndCondition',
      offer_description: 'offerDescription',
      tnc_url: 'termsAndConditionsUrl',
      valid_on_desc: 'validOnDesc',
      offer_data: 'offerData',
      comments: 'comments',
      min_spend: 'minSpend',
      max_spend: 'maxSpend',
      max_discount: 'maxDiscount',
      percent_discount: 'percentDiscount',
      fixed_discount_amount: 'fixedDiscountAmount',
      offer_type: 'offerType',
    };
  }
}
