import Base from '../Base';
import { BureauProviderEnum, OnboardingCustomerBureauTypeEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { BureauReportDataType } from 'Contracts/types/Bureau';
import { BureauApiVersionEnum, BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { BureauServiceSourceEnum } from '../contracts/enums';
import { BureauApiResponseType } from '../contracts/types';

export type FetchBureauReportRequestDataType = {
  pan?: string;
  mobile: number;
  firstName: string;
  lastName: string;
  birthDate?: string;
  interval?: number;
  apiVersion?: BureauApiVersionEnum;
  consent: boolean;
  consentData?: Record<string, unknown>;
};

export type FetchBureauReportResponseDataType = {
  type: BureauReportTypeEnum;
  report?: BureauReportDataType;
  fetchDate: string;
  bureauRating: BureauRatingEnum;
  provider: BureauProviderEnum;
  customerReportType: OnboardingCustomerBureauTypeEnum;
};

export type FetchBureauResponseType = BureauApiResponseType<FetchBureauReportResponseDataType>;

export default class FetchBureauReport extends Base<FetchBureauReportRequestDataType, FetchBureauResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/get-report';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: BureauServiceSourceEnum.NOVIO,
      'x-api-key': this.apiKey,
    };
  }
}
