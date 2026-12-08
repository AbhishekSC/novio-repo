import Base from '../Base';
import { NovioApiResponseType } from '../contracts/types/core';
import { NovioScoreLanguageEnum } from '../contracts/enum/core';
import Validator from './Validator';
import { BureauSummaryDataType } from 'Contracts/types/Bureau';
import { VideoBureauSummaryType } from 'Contracts/types/NovioScore';

export type NovioScoreGenerateVideoPropsRequestType = {
  mobile: number;
  language: NovioScoreLanguageEnum;
  bureauSummary?: BureauSummaryDataType;
  videoBureauSummary?: VideoBureauSummaryType;
  generateAudio?: boolean;
};

export type VideoPropsResponseType = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  videoProps: Record<string, any>;
  duration: number;
};

export type NovioScoreGenerateVideoPropsResponseType = NovioApiResponseType<VideoPropsResponseType>;

export default class GenerateVideoProps extends Base<
  NovioScoreGenerateVideoPropsRequestType,
  NovioScoreGenerateVideoPropsResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/generate-props';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
