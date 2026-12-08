import _ from 'lodash';

import Base from 'App/Libraries/CredilioApi/Base';
import Validator from 'App/Libraries/CredilioApi/CreditCardApplicationList/Validator';
import { ApplicationCreatedByEnum, SourcingPlatformEnum } from '../contracts/enum/core';
import { CredilioApiResponseType } from 'App/Libraries/CredilioApi/contracts/types/core';
import { DateTime } from 'luxon';
import { LenderEnum } from 'Contracts/enums/Lender';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import { CustomerLeadTypeEnum } from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import { AdvisorTypeEnum } from 'Contracts/enums/Advisor';

export type CreditCardApplicationListRequestType = {
  mobile?: number;
  pan?: string;
  currentValues: string[];
  page?: number;
  limit?: number;
};

export type FetchedCreditCardApplicationsType = {
  applicationFormId: number;
  applicationReferenceNumber?: string;
  lastUpdatedDate: string;
  createdBy: ApplicationCreatedByEnum;
  sourcingPlatform: SourcingPlatformEnum;
  currentValue: string;
  resumeUrl?: string;
  advisorMobileNumber?: number;
  cardName?: string;
  cardImage?: string;
  sourceName?: string;
  createdDate: DateTime;
  techStatus: string;
  subStatus?: string;
  sourceType?: string;
  lenderName?: string;
  headline?: string;
  feature1?: string;
  feature2?: string;
  feature3?: string;
  uses?: Record<string, unknown>;
  lenderId?: LenderEnum;
  productId: ProductEnum;
  journeyType: CustomerLeadTypeEnum;
  advisorType: AdvisorTypeEnum | undefined;
};

export type CreditCardApplicationListResponseDataType = {
  applications: FetchedCreditCardApplicationsType[];
  credilioGildUrl: string;
  total: number;
  perPage: number;
  currentPage: number;
};

export type CreditCardApplicationListResponseType = CredilioApiResponseType<CreditCardApplicationListResponseDataType>;

export default class CreditCardApplicationListApiService extends Base<
  CreditCardApplicationListRequestType,
  CreditCardApplicationListResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/application/list';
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
