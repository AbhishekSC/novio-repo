import Validator from './Validator';
import Base from '../Base';
import { MtuzoAction } from '../contract/enums';
import Utils from 'App/Utils/Utils';

export type CardsByBrandRequestType = {
  action: MtuzoAction;
  brandCode: string;
  cardCodes: Array<string>;
  iso?: string;
};

type CardsByBrandApiRequestType = {
  action: MtuzoAction;
  brand_code: string;
  cardcodes: Array<string>;
  iso?: string;
};

export type CardsByBrandResponseType = {
  success: boolean;
  message: string;
  response: CardsByBrandDataType[];
};

type CardsByBrandApiResponseType = {
  success: boolean;
  message: string;
  response: ApiResponseDataType;
};

export type CardsByBrandDataType = {
  cardCode: string;
  cardName: string;
  offersMeta: Record<string, unknown>;
  offerCount: number;
  offers: Record<string, unknown>[];
  offerCode: string;
  highlight: string;
  offerSource: string;
};

type ApiResponseDataType = {
  card_code: string;
  card_name: string;
  'offers-meta': Record<string, unknown>;
  offercount: number;
  offers: Record<string, unknown>[];
  offercode: string;
  highlight: string;
  offer_source: string;
};

export default class CardsByBrand extends Base<
  CardsByBrandRequestType,
  CardsByBrandApiRequestType,
  CardsByBrandResponseType,
  CardsByBrandApiResponseType,
  ApiResponseDataType,
  CardsByBrandDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof CardsByBrandRequestType, keyof CardsByBrandApiRequestType> {
    return {
      action: 'action',
      brandCode: 'brand_code',
      cardCodes: 'cardcodes',
      iso: 'iso',
    };
  }

  public responseKeyMap(): Record<keyof CardsByBrandApiResponseType, keyof CardsByBrandResponseType> {
    return {
      success: 'success',
      message: 'message',
      response: 'response',
    };
  }

  public get defaultRequestData(): Partial<CardsByBrandRequestType> {
    return {
      iso: 'in',
    };
  }

  public dataResponseKeyMap(): Record<keyof ApiResponseDataType, keyof CardsByBrandDataType> {
    return {
      card_code: 'cardCode',
      card_name: 'cardName',
      'offers-meta': 'offersMeta',
      offercount: 'offerCount',
      offers: 'offers',
      offercode: 'offerCode',
      highlight: 'highlight',
      offer_source: 'offerSource',
    };
  }

  public processResponse(
    data: Partial<CardsByBrandResponseType>,
  ): Array<CardsByBrandResponseType | []> | Record<string, unknown> {
    return Utils.toCamelCase(data);
  }
}
