import Validator from './Validator';
import Base from '../Base';
import { NovioApiResponseType } from '../contracts/types/core';
import { GenerateNovioScoreStatusEnum } from '../contracts/enum/core';

export type NovioScoreGetVideoStatusRequestType = {
  mobile: number;
};

export type GetVideoStatusResponseDataType = {
  status: GenerateNovioScoreStatusEnum;
  url?: string;
  createdAt?: string;
};

export type NovioScoreGetVideoStatusResponseType = NovioApiResponseType<GetVideoStatusResponseDataType>;

export default class GetVideoStatus extends Base<
  NovioScoreGetVideoStatusRequestType,
  NovioScoreGetVideoStatusResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/get-status';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
