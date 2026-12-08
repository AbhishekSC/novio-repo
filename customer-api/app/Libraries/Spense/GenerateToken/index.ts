import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import Utils from 'App/Utils/Utils';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export type GenerateTokenRequestDataType = {
  mobile: string;
  sbmEmail: string;
  customerCode: string;
  module: string;
  redirectUrl?: string;
  journeyType: SpenseJourneyTypeEnum;
};

type GenerateTokenApiRequestDataType = {
  phone: string;
  email: string;
  customerId: string;
  module: string;
  redirect_url: string;
  journeyType: SpenseJourneyTypeEnum;
};

type GenerateTokenApiResponseDataType = {
  token: string;
};

export type GenerateTokenResponseDataType = {
  type?: string;
  token: string;
  message?: string;
  url: string;
  redirectUrl?: string;
};

export default class GenerateTokenService extends Base<
  GenerateTokenRequestDataType,
  GenerateTokenApiRequestDataType,
  GenerateTokenApiResponseDataType,
  GenerateTokenResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof GenerateTokenRequestDataType, keyof GenerateTokenApiRequestDataType> {
    return {
      mobile: 'phone',
      sbmEmail: 'email',
      customerCode: 'customerId',
      module: 'module',
      redirectUrl: 'redirect_url',
      journeyType: 'journeyType',
    };
  }

  public responseKeyMap(): Record<keyof GenerateTokenApiResponseDataType, keyof GenerateTokenResponseDataType> {
    return {
      token: 'token',
    };
  }

  public get defaultRequestData(): Record<string, unknown> {
    return {};
  }

  public processRequestBeforeQuery(data: Partial<GenerateTokenApiRequestDataType>): Record<string, unknown> {
    const attributes = _.omit(data, 'phone', 'email', 'redirect_url');
    return {
      phone: data.phone,
      email: data.email,
      attributes,
      module: data.module,
      ...this.defaultRequestData,
      ...(data.redirect_url ? { redirect_url: data.redirect_url } : {}),
    };
  }

  public get serviceEndpoint(): string {
    return Utils.isProduction() ? '/sbm_smt_prd/api/user/sso/' : '/sbm_smt_uat/api/user/sso/';
  }

  public get redirectUrl(): string {
    return Utils.isProduction() ? 'https://app.novio.in/ETja' : 'https://dev-app.novio.in/ETja';
  }
}
