import Base from '../Base';
import { NovioApiResponseType } from '../contracts/types/core';
import { GenerateNovioScoreStatusEnum } from '../contracts/enum/core';
import Validator from './Validator';
import { PdfBureauSummaryType } from 'Contracts/types/NovioScore';

export type NovioScoreGeneratePdfRequestType = {
  mobile: number;
  pdfBureauSummary?: PdfBureauSummaryType;
  customerDetails?: {
    fullName: string;
    pan?: string;
    mobile: number;
  };
  regenerate?: boolean;
};

export type GeneratePdfResponseType = {
  status: GenerateNovioScoreStatusEnum;
  renderId?: string;
  url?: string;
};

export type NovioScoreGeneratePdfResponseType = NovioApiResponseType<GeneratePdfResponseType>;

export default class GeneratePdf extends Base<NovioScoreGeneratePdfRequestType, NovioScoreGeneratePdfResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/generate-pdf';
  }

  public get getDefaultHeader(): Record<string, string> {
    return {
      source: 'NOVIO',
      'x-api-key': this.apiKey,
    };
  }
}
