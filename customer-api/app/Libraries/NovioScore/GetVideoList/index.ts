import Base from '../Base';
import { GenerateNovioScoreStatusEnum, NovioScoreLanguageEnum } from '../contracts/enum/core';
import { NovioApiResponseType } from '../contracts/types/core';
import Validator from './Validator';

export type BureauScoreHistoryType = { year: number; month: number; score: number };

export type NovioScoreVideoListRequestType = {
  mobile: number;
};

export type VideoListResponseType = {
  videoList: VideoListType[];
};

export type VideoListType = {
  videoUrl: string;
  language: NovioScoreLanguageEnum;
  createdAt: string | null;
  status: GenerateNovioScoreStatusEnum;
  generationTime: number;
  generationCost: number;
  duration: number;
  progress: number;
};

export type NovioScoreVideoListResponseType = NovioApiResponseType<VideoListResponseType>;

export default class GetVideoList extends Base<NovioScoreVideoListRequestType, NovioScoreVideoListResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/video-list';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
