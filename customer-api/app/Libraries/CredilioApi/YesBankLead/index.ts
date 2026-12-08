import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { CredilioApiResponseType } from '../contracts/types/core';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import Base from '../Base';
import _ from 'lodash';
import Validator from './Validator';
import { YesBankCreditCardSubStatusEnum, YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { NovioTrackingDataType } from 'Contracts/types/NovioTracking';

export type YesBankLeadRequestType = {
  mobile: number;
  pan: string;
  pincode?: number;
  fullName: string;
  lastName: string;
  code?: string;
  employmentType?: CustomerEmploymentTypeEnum;
  netMonthlySalary?: number;
  annualIncome?: number;
  organizationCode?: string;
  referrer?: string;
  utmSource?: string;
  utmCampaign?: string;
  utmMeta?: Record<string, unknown>;
};

export type YesBankLeadResponseType = CredilioApiResponseType<
  {
    leadId?: number;
    mobile?: number;
    productId?: string;
    message?: string;
    sourceType?: CustomerLeadSourceTypeEnum;
    redirectionType?: OfferBannerTargetEnum;
    status: YesCustomerStatusEnum;
    subStatus?: YesBankCreditCardSubStatusEnum;
    redirectionUrl?: string;
    cardId?: string;
    cardName?: string;
  } & NovioTrackingDataType
>;

export default class YesBankLeadService extends Base<YesBankLeadRequestType, YesBankLeadResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/yes-novio/lead/new';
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
