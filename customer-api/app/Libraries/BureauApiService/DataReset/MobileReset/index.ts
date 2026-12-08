import Base from '../../Base';
import { BureauServiceSourceEnum } from '../../contracts/enums';
import { BureauApiResponseType } from '../../contracts/types';
import Validator from './Validator';

export type ResetMobileRequestDataType = {
  mobile: number;
  newMobile: number;
};

export type ResetMobileResponseDataType = {
  success: boolean;
};

export type ResetMobileResponseType = BureauApiResponseType<ResetMobileResponseDataType>;

export default class ResetMobileService extends Base<ResetMobileRequestDataType, ResetMobileResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/reset-mobile';
  }

  // public get apiEndpointUrl(): string {
  //   return [this.apiBaseUrl, 'bureau-api', this.serviceEndpoint].join('/');
  // }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: BureauServiceSourceEnum.NOVIO,
      'x-api-key': this.apiKey,
    };
  }
}
