import Base from '../Base';
import { NovioApiResponseType } from '../contracts/types/core';
import { GenerateNovioScoreStatusEnum, NovioScoreLanguageEnum } from '../contracts/enum/core';
import Validator from './Validator';
import { BureauSummaryDataType } from 'Contracts/types/Bureau';
import { VideoBureauSummaryType } from 'Contracts/types/NovioScore';

export type NovioScoreGenerateVideoRequestType = {
  mobile: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  customerDetails?: Record<string, any>;
  bureauSummary?: BureauSummaryDataType;
  videoBureauSummary?: VideoBureauSummaryType;
  language: NovioScoreLanguageEnum;
};

export type GenerateVideoResponseType = {
  status: GenerateNovioScoreStatusEnum;
  renderId?: string;
  url?: string;
  returningCount?: number;
};

export type NovioScoreGenerateVideoResponseType = NovioApiResponseType<GenerateVideoResponseType>;

export default class GenerateVideo extends Base<
  NovioScoreGenerateVideoRequestType,
  NovioScoreGenerateVideoResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/generate-video';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
