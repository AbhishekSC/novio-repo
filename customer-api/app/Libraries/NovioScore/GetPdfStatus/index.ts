import Validator from './Validator';
import Base from '../Base';
import { NovioApiResponseType } from '../contracts/types/core';
import { GenerateNovioScoreStatusEnum } from '../contracts/enum/core';

export type NovioScoreGetPdfStatusRequestType = {
  mobile: number;
};

export type GetPdfStatusResponseDataType = {
  status: GenerateNovioScoreStatusEnum;
  url?: string;
};

export type NovioScoreGetPdfStatusResponseType = NovioApiResponseType<GetPdfStatusResponseDataType>;

export default class GetPdfStatus extends Base<NovioScoreGetPdfStatusRequestType, NovioScoreGetPdfStatusResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/get-pdf-status';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
