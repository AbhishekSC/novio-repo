import Base from '../Base';
import { BureauProviderEnum, OnboardingCustomerBureauTypeEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { BureauReportDataType } from 'Contracts/types/Bureau';
import { BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { BureauServiceSourceEnum } from '../contracts/enums';
import { BureauApiResponseType } from '../contracts/types';

export type FetchExistingBureauReportRequestDataType = {
  mobile: number;
  interval?: number;
  rawReportRequired?: boolean;
};

export type FetchExistingBureauReportResponseDataType = {
  type: BureauReportTypeEnum;
  report: BureauReportDataType | null;
  rawReport: Record<string, unknown> | null;
  fetchDate: string | null;
  bureauRating?: BureauRatingEnum;
  bureauProvider: BureauProviderEnum;
  customerReportType: OnboardingCustomerBureauTypeEnum;
};

export type FetchExistingBureauResponseType = BureauApiResponseType<FetchExistingBureauReportResponseDataType>;

export default class FetchExistingBureauReport extends Base<
  FetchExistingBureauReportRequestDataType,
  FetchExistingBureauResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/get-existing-report';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: BureauServiceSourceEnum.NOVIO,
      'x-api-key': this.apiKey,
    };
  }
}
