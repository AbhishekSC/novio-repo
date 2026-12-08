import NovioScoreRequestResponseLog from 'App/Models/NovioScoreRequestResponseLog';
import {
  GenerateNovioScoreStatusEnum,
  NovioScoreApiStatusEnum,
  NovioScoreLanguageEnum,
  NovioScoreStepEnum,
} from './contracts/enum/core';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import GetVideoList, { NovioScoreVideoListResponseType } from './GetVideoList';
import GetVideoStatus, { GetVideoStatusResponseDataType } from './GetVideoStatus';
import GetPdfStatus, { GetPdfStatusResponseDataType } from './GetPdfStatus';
import _ from 'lodash';
import GenerateVideo from './GenerateVideo';
import GenerateAudio, { GenerateAudioResponseType } from './GenerateAudio';
import { BureauSummaryDataType } from 'Contracts/types/Bureau';
import { PdfBureauSummaryType, VideoBureauSummaryType } from 'Contracts/types/NovioScore';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import { VideoPropsResponseType } from './GenerateVideoProps';
import GenerateVideoProps from './GenerateVideoProps';
import GeneratePdf from './GeneratePdf';

export type GenerateVideoResponseType = {
  status: GenerateNovioScoreStatusEnum;
  url?: string;
};

export type GeneratePdfResponseType = {
  status: GenerateNovioScoreStatusEnum;
  renderId?: string;
  url?: string;
};

class NovioScoreApiService {
  private getNovioScoreCode(step: NovioScoreStepEnum): MonitoringCode {
    const mapping = {
      [NovioScoreStepEnum.GENERATE_VIDEO]: MonitoringCode.NOVIO_SCORE_GENERATE_VIDEO,
      [NovioScoreStepEnum.GENERATE_AUDIO]: MonitoringCode.NOVIO_SCORE_GENERATE_AUDIO,
      [NovioScoreStepEnum.VIDEO_LIST]: MonitoringCode.NOVIO_SCORE_VIDEO_LIST,
      [NovioScoreStepEnum.GENERATE_VIDEO_PROPS]: MonitoringCode.NOVIO_SCORE_GENERATE_VIDEO_PROPS,
      [NovioScoreStepEnum.VIDEO_STATUS]: MonitoringCode.NOVIO_SCORE_VIDEO_STATUS,
      [NovioScoreStepEnum.GENERATE_PDF]: MonitoringCode.NOVIO_SCORE_GENERATE_PDF,
      [NovioScoreStepEnum.PDF_STATUS]: MonitoringCode.NOVIO_SCORE_PDF_STATUS,
    };
    return mapping[step];
  }

  private async storeError({
    error,
    step,
    customerId,
    adminId,
    requestData,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    step: NovioScoreStepEnum;
    customerId?: number;
    adminId?: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    requestData?: Record<string, any>;
  }): Promise<void> {
    const message = error?.response?.data
      ? error.response?.data
      : error.messages && _.isObject(error.messages)
      ? Object.entries(error.messages)
          .map((msg) => msg.join(' - '))
          .join(',')
      : error.messages || error.response?.data?.message || error.message || error;

    MonitoringService.logMetric({
      code: this.getNovioScoreCode(step),
      status: 'error',
      error: { errorDetails: message },
      payload: requestData,
    });

    await NovioScoreRequestResponseLog.validateCreate({
      customerId,
      adminId,
      step,
      request: requestData,
      status: NovioScoreApiStatusEnum.FAILED,
      errorDetails: { message },
    });
  }

  public async generateVideo({
    customerId,
    mobile,
    customerDetails,
    bureauSummary,
    videoBureauSummary,
    language,
  }: {
    customerId: number;
    mobile: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    customerDetails?: Record<string, any>;
    bureauSummary?: BureauSummaryDataType;
    videoBureauSummary?: VideoBureauSummaryType;
    language: NovioScoreLanguageEnum;
  }): Promise<GenerateVideoResponseType> {
    const requestData = { mobile, customerDetails, bureauSummary, videoBureauSummary, language };
    const step = NovioScoreStepEnum.GENERATE_VIDEO;

    try {
      const generateNovioScore = new GenerateVideo();
      const generateNovioScoreResponse = await generateNovioScore.call(requestData);
      const response = generateNovioScoreResponse.response;

      await NovioScoreRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: generateNovioScoreResponse.responseTime,
      });

      if (response?.success && response?.data) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: generateNovioScoreResponse.responseTime,
          status: 'success',
          response,
        });

        return { status: response.data.status, url: response.data.url };
      }

      MonitoringService.logMetric({
        code: this.getNovioScoreCode(step),
        responseTime: generateNovioScoreResponse.responseTime,
        status: 'error',
        response,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    } catch (error) {
      await this.storeError({
        error,
        step,
        customerId,
        requestData,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    }
  }

  public async getVideoStatus({
    customerId,
    mobile,
  }: {
    customerId: number;
    mobile: number;
  }): Promise<GetVideoStatusResponseDataType> {
    const requestData = { mobile };
    const step = NovioScoreStepEnum.VIDEO_STATUS;

    try {
      const getVideoStatusService = new GetVideoStatus();
      const getVideoStatusResponse = await getVideoStatusService.call(requestData, HttpMethodEnum.GET);
      const response = getVideoStatusResponse.response;

      await NovioScoreRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: getVideoStatusResponse.responseTime,
      });

      if (response?.success && response?.data) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: getVideoStatusResponse.responseTime,
          status: 'success',
          payload: requestData,
          response,
        });

        return { status: response.data.status, url: response.data.url, createdAt: response.data.createdAt };
      }

      MonitoringService.logMetric({
        code: this.getNovioScoreCode(step),
        responseTime: getVideoStatusResponse.responseTime,
        status: 'error',
        payload: requestData,
        response,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    } catch (error) {
      await this.storeError({
        error,
        step,
        customerId,
        requestData,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    }
  }

  public async getVideoList({
    customerId,
    mobile,
  }: {
    customerId: number;
    mobile: number;
  }): Promise<NovioScoreVideoListResponseType> {
    const requestData = { mobile };
    const step = NovioScoreStepEnum.VIDEO_LIST;

    try {
      const videoListService = new GetVideoList();
      const videoListResponse = await videoListService.call(requestData, HttpMethodEnum.GET);
      const response = videoListResponse?.response;

      await NovioScoreRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: videoListResponse.responseTime,
      });

      if (response?.success) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: videoListResponse.responseTime,
          status: 'success',
          payload: requestData,
          response,
        });
      } else {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: videoListResponse.responseTime,
          status: 'error',
          payload: requestData,
          response,
        });
      }

      return response as NovioScoreVideoListResponseType;
    } catch (error) {
      await this.storeError({
        error,
        step,
        customerId,
        requestData,
      });

      return {
        success: false,
        message: error.message,
      };
    }
  }

  public async generateAudio({
    text,
    language,
    adminId,
    mobile,
  }: {
    text: string;
    language: NovioScoreLanguageEnum;
    adminId: number;
    mobile: number;
  }): Promise<GenerateAudioResponseType> {
    const step = NovioScoreStepEnum.GENERATE_AUDIO;
    const requestData = { text, language, adminId, mobile };

    try {
      const generateAudio = new GenerateAudio();
      const generateAudioResponse = await generateAudio.call({ text, language, mobile });
      const response = generateAudioResponse.response;

      await NovioScoreRequestResponseLog.validateCreate({
        adminId: adminId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: generateAudioResponse.responseTime,
      });

      if (response?.success && response?.data) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: generateAudioResponse.responseTime,
          status: 'success',
          payload: requestData,
          response,
        });

        return { audioUrl: response.data.audioUrl, duration: response.data.duration };
      }

      MonitoringService.logMetric({
        code: this.getNovioScoreCode(step),
        responseTime: generateAudioResponse.responseTime,
        status: 'error',
        payload: requestData,
        response,
      });

      throw new UnProcessableException('Error Generating Audio');
    } catch (error) {
      await this.storeError({
        error,
        step,
        adminId,
        requestData,
      });

      throw error;
    }
  }

  public async getVideoProps({
    language,
    adminId,
    mobile,
    bureauSummary,
    videoBureauSummary,
    generateAudio,
  }: {
    language: NovioScoreLanguageEnum;
    adminId: number;
    mobile: number;
    bureauSummary?: BureauSummaryDataType;
    videoBureauSummary?: VideoBureauSummaryType;
    generateAudio?: boolean;
  }): Promise<VideoPropsResponseType> {
    const step = NovioScoreStepEnum.GENERATE_VIDEO_PROPS;
    const requestData = { bureauSummary, videoBureauSummary, language, adminId, mobile, generateAudio };

    try {
      const generateVideoProps = new GenerateVideoProps();
      const generateVideoPropsResponse = await generateVideoProps.call(requestData);
      const response = generateVideoPropsResponse.response;

      await NovioScoreRequestResponseLog.validateCreate({
        adminId: adminId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: generateVideoPropsResponse.responseTime,
      });

      if (response?.success && response?.data) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: generateVideoPropsResponse.responseTime,
          status: 'success',
          payload: requestData,
          response,
        });

        return { videoProps: response.data.videoProps, duration: response.data.duration || 0 };
      }

      MonitoringService.logMetric({
        code: this.getNovioScoreCode(step),
        responseTime: generateVideoPropsResponse.responseTime,
        status: 'error',
        payload: requestData,
        response,
      });

      throw new UnProcessableException('Error Generating Video Props');
    } catch (error) {
      await this.storeError({
        error,
        step,
        adminId,
        requestData,
      });

      throw error;
    }
  }

  public async generatePdfReport({
    customerId,
    mobile,
    pdfBureauSummary,
    customerDetails,
    regenerate,
  }: {
    customerId: number;
    mobile: number;
    pdfBureauSummary?: PdfBureauSummaryType;
    customerDetails?: {
      fullName: string;
      pan?: string;
      mobile: number;
    };
    regenerate?: boolean;
  }): Promise<GeneratePdfResponseType> {
    const requestData = { mobile, pdfBureauSummary, customerDetails, regenerate };
    const step = NovioScoreStepEnum.GENERATE_PDF;
    try {
      const generateNovioScorePdf = new GeneratePdf();
      const { response, responseTime } = await generateNovioScorePdf.call(requestData);

      await NovioScoreRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: responseTime,
      });

      if (response?.success && response?.data) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: responseTime,
          status: 'success',
          response,
        });

        return { status: response.data.status, url: response.data.url };
      }

      MonitoringService.logMetric({
        code: this.getNovioScoreCode(step),
        responseTime: responseTime,
        status: 'error',
        response,
      });
      return { status: GenerateNovioScoreStatusEnum.FAILED };
    } catch (error) {
      await this.storeError({
        error,
        step,
        customerId,
        requestData,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    }
  }

  public async getPdfStatus({
    customerId,
    mobile,
  }: {
    customerId: number;
    mobile: number;
  }): Promise<GetPdfStatusResponseDataType> {
    const requestData = { mobile };
    const step = NovioScoreStepEnum.PDF_STATUS;

    try {
      const getPdfStatusService = new GetPdfStatus();
      const getPdfStatusResponse = await getPdfStatusService.call(requestData, HttpMethodEnum.GET);
      const response = getPdfStatusResponse.response;

      await NovioScoreRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        response: response,
        status: response?.success ? NovioScoreApiStatusEnum.SUCCESS : NovioScoreApiStatusEnum.FAILED,
        responseTime: getPdfStatusResponse.responseTime,
      });

      if (response?.success && response?.data) {
        MonitoringService.logMetric({
          code: this.getNovioScoreCode(step),
          responseTime: getPdfStatusResponse.responseTime,
          status: 'success',
          payload: requestData,
          response,
        });

        return { status: response.data.status, url: response.data.url };
      }

      MonitoringService.logMetric({
        code: this.getNovioScoreCode(step),
        responseTime: getPdfStatusResponse.responseTime,
        status: 'error',
        payload: requestData,
        response,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    } catch (error) {
      await this.storeError({
        error,
        step,
        customerId,
        requestData,
      });

      return { status: GenerateNovioScoreStatusEnum.FAILED };
    }
  }
}

export default new NovioScoreApiService();
