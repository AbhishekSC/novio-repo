import Base from '../Base';
import { NovioApiResponseType } from '../contracts/types/core';
import { NovioScoreLanguageEnum } from '../contracts/enum/core';
import Validator from './Validator';

export type NovioScoreGenerateAudioRequestType = {
  mobile: number;
  language: NovioScoreLanguageEnum;
  text: string;
};

export type GenerateAudioResponseType = {
  audioUrl: string;
  duration: number;
};

export type NovioScoreGenerateAudioResponseType = NovioApiResponseType<GenerateAudioResponseType>;

export default class GenerateAudio extends Base<
  NovioScoreGenerateAudioRequestType,
  NovioScoreGenerateAudioResponseType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/generate-audio';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
