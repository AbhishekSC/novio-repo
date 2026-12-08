import _ from 'lodash';
import Base from 'App/Libraries/CredilioApi/Base';
import { ApplicationCreatedByEnum, SourcingPlatformEnum } from '../contracts/enum/core';
import { CredilioApiResponseType } from 'App/Libraries/CredilioApi/contracts/types/core';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import { CustomerLeadTypeEnum } from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import Validator from './Validator';

export type FetchCreditCardApplicationsRequestType = {
  mobile?: number;
  pan?: string;
  currentValues: string[];
};

export type FetchedCreditCardApplicationType = {
  customerLeadId: number;
  lenderId?: LenderEnum;
  currentValue: string;
  journeyType: CustomerLeadTypeEnum;
  createdBy: ApplicationCreatedByEnum;
  productId: ProductEnum;
  subStatus: string | null;
  techStatus: string | null;
  cardName: string;
  sourcingPlatform: SourcingPlatformEnum;
  resumeLink: string;
};

export type FetchCreditCardApplicationsResponseType = CredilioApiResponseType<FetchedCreditCardApplicationType[]>;

export default class FetchCreditCardApplicationsApiService extends Base<
  FetchCreditCardApplicationsRequestType,
  FetchCreditCardApplicationsResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/applications/fetch';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public processResponseBeforeTranspose(data: Record<string, any>): Record<string, any> {
    if (data?.result?.message) {
      const message = data.result.message;
      const payload = _.omit(data, 'result');
      return {
        ...payload,
        message,
      };
    }

    return data;
  }
}
