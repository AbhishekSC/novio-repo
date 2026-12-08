import _ from 'lodash';
import Base from '../Base';
import Validator from './Validator';
import { BureauApiResponseType } from '../contracts/types';
import { BureauSummaryDataType } from 'Contracts/types/Bureau';

export type FetchBureauSummaryRequestDataType = {
  mobile: number;
};

export type FetchBureauSummaryResponseDataType = {
  bureauSummary: BureauSummaryDataType;
};

export type FetchBureauSummaryResponseType = BureauApiResponseType<FetchBureauSummaryResponseDataType>;

export default class FetchBureauSummary extends Base<
  FetchBureauSummaryRequestDataType,
  FetchBureauSummaryResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/get-summary';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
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
