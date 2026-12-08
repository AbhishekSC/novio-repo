import Env from '@ioc:Adonis/Core/Env';
import GenerateAuthToken, { GenerateAuthTokenRequestDataType } from './GenerateAuthToken';
import EdenredVoucher, { VoucherRequestDataType, VoucherResponseType } from './Voucher';
import { EdenRedStepEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import Utils from 'App/Utils/Utils';
import { EdenRedErrorCategoryEnum, EdenRedErrorCodeEnum } from 'Contracts/enums/Rewards';
import { EdenRedErrorCodeMapping } from 'Contracts/constants/Rewards';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import _ from 'lodash';
import crypto from 'node:crypto';

export enum EdenredStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
  FAILED = 'FAILED',
}

type EdenredVoucherHeaderType = {
  'X-Client-Id': string;
  'X-Client-Secret': string;
  'X-Correlation-Id'?: string;
};

export type EdenredVoucherAssignmentRequestType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
  request: VoucherRequestDataType;
};

export type EdenRedErrorDetailResponseType = {
  meta: {
    messages: {
      code: EdenRedErrorCodeEnum;
      level: string;
      text: string;
    }[];
    status: string;
  };
  httpStatus: number | string;
};

type CustomerVoucherRequestType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
};

const EdenredApiCodeMappings = {
  [EdenRedStepEnum.AUTHENTICATION]: MonitoringCode.EDENRED_AUTHENTICATION,
  [EdenRedStepEnum.MULTI_VOUCHER]: MonitoringCode.EDENRED_MULTI_VOUCHER,
};

class EdenredService {
  public getEdenredApiCode(code: EdenRedStepEnum): MonitoringCode {
    return EdenredApiCodeMappings[code];
  }

  public get edenredXClientId(): string {
    return Env.get('EDENRED_X_CLIENT_ID');
  }

  public get edenredXClientSecret(): string {
    return Env.get('EDENRED_X_CLIENT_SECRET');
  }

  public get clientId(): string {
    return Env.get('EDENRED_CLIENT_ID');
  }

  public get clientSecret(): string {
    return Env.get('EDENRED_CLIENT_SECRET');
  }

  public get clientGrantType(): string {
    return Env.get('EDENRED_GRANT_TYPE');
  }

  public get clientScope(): string {
    return Env.get('EDENRED_SCOPE');
  }

  private getEdenredHeaderDetail(): EdenredVoucherHeaderType {
    return {
      'X-Client-Id': this.edenredXClientId,
      'X-Client-Secret': this.edenredXClientSecret,
    };
  }

  private getAuthRequestDetail(): GenerateAuthTokenRequestDataType {
    return {
      clientId: this.clientId,
      clientSecret: this.clientSecret,
      grantType: this.clientGrantType,
      scope: this.clientScope,
    };
  }

  public async edenredVoucherAssignment(
    payload: EdenredVoucherAssignmentRequestType,
    retryCount = 0,
    xCorrelationId?: string,
  ): Promise<{
    response?: VoucherResponseType;
    status: EdenredStatusEnum;
    xCorrelationId?: string;
  }> {
    if (retryCount >= 3) {
      return { status: EdenredStatusEnum.FAILED };
    }

    if (retryCount > 0) {
      await Utils.delay(45000);
    }
    const correlationId = xCorrelationId || crypto.randomUUID();
    try {
      const voucherAssignmentResponse = await this.multiVoucherAssignment(payload, correlationId);
      if (voucherAssignmentResponse.status === EdenredStatusEnum.SUCCESS && voucherAssignmentResponse.response) {
        return {
          response: voucherAssignmentResponse.response,
          status: voucherAssignmentResponse.status,
          xCorrelationId: correlationId,
        };
      }

      return this.handleRetryVoucherAssignment(
        voucherAssignmentResponse.errorDetails,
        payload,
        retryCount,
        correlationId,
      );
    } catch (error) {
      return { status: EdenredStatusEnum.FAILED };
    }
  }

  private async handleRetryVoucherAssignment(
    errorDetails: EdenRedErrorDetailResponseType | undefined,
    payload: EdenredVoucherAssignmentRequestType,
    retryCount: number,
    xCorrelationId?: string,
  ): Promise<{
    response?: VoucherResponseType;
    status: EdenredStatusEnum;
    xCorrelationId?: string;
  }> {
    if (errorDetails?.httpStatus === 'ECONNABORTED') {
      return this.edenredVoucherAssignment(payload, retryCount + 1, xCorrelationId);
    }

    if (!errorDetails?.meta || !errorDetails?.meta?.messages?.length) {
      return this.edenredVoucherAssignment(payload, retryCount + 1, xCorrelationId);
    }

    const [message] = errorDetails.meta.messages;
    const edenRedError = EdenRedErrorCodeMapping[message.code]?.[errorDetails.httpStatus];

    if (!edenRedError) {
      return this.edenredVoucherAssignment(payload, retryCount + 1, xCorrelationId);
    }

    return this.handleCategoryRetryVoucherAssignment(edenRedError.category, payload, retryCount, xCorrelationId);
  }

  private async handleCategoryRetryVoucherAssignment(
    category: EdenRedErrorCategoryEnum,
    payload: EdenredVoucherAssignmentRequestType,
    retryCount: number,
    xCorrelationId?: string,
  ): Promise<{
    response?: VoucherResponseType;
    status: EdenredStatusEnum;
    xCorrelationId?: string;
  }> {
    switch (category) {
      case EdenRedErrorCategoryEnum.A:
        await Cache.forget(CacheKeyEnum.EDENRED_AUTH_TOKEN);
        return this.edenredVoucherAssignment(payload, retryCount + 1);
      case EdenRedErrorCategoryEnum.B:
        if (retryCount === 2) {
          const correlationId = crypto.randomUUID();
          const voucherAssignmentResponse = await this.multiVoucherAssignment(payload, correlationId);
          if (voucherAssignmentResponse.status === EdenredStatusEnum.SUCCESS && voucherAssignmentResponse.response) {
            return {
              response: voucherAssignmentResponse.response,
              status: voucherAssignmentResponse.status,
              xCorrelationId: correlationId,
            };
          }
        }
        return this.edenredVoucherAssignment(payload, retryCount + 1, xCorrelationId);

      case EdenRedErrorCategoryEnum.C:
      case EdenRedErrorCategoryEnum.F:
        return { status: EdenredStatusEnum.FAILED };

      case EdenRedErrorCategoryEnum.D:
        return this.edenredVoucherAssignment(payload, retryCount + 1, xCorrelationId);
      case EdenRedErrorCategoryEnum.E:
        return this.edenredVoucherAssignment(payload, retryCount + 1);
      default:
        return { status: EdenredStatusEnum.FAILED };
    }
  }

  public async multiVoucherAssignment(
    payload: EdenredVoucherAssignmentRequestType,
    xCorrelationId: string,
  ): Promise<{
    response?: VoucherResponseType;
    status: EdenredStatusEnum;
    errorDetails?: EdenRedErrorDetailResponseType;
  }> {
    const step = EdenRedStepEnum.MULTI_VOUCHER;
    const { request: data, ...customerData } = payload;
    const headers = this.getEdenredHeaderDetail();
    headers['X-Correlation-Id'] = xCorrelationId;

    try {
      const authToken = await this.getAuthToken(customerData);
      const edenredVoucher = new EdenredVoucher();
      const responseData = await edenredVoucher.call(data, headers, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.EDENRED,
        request: {
          data,
          headers,
        },
        ...customerData,
        ...responseData,
      });

      const response = responseData.response;
      if (response && response.data && response.meta) {
        MonitoringService.logMetric({
          code: this.getEdenredApiCode(step),
          responseTime: responseData.responseTime,
          status: 'success',
          payload: data,
          response: responseData.response,
        });
        return {
          response: { data: response.data, meta: response.meta },
          status: EdenredStatusEnum.SUCCESS,
        };
      }

      MonitoringService.logMetric({
        code: this.getEdenredApiCode(step),
        responseTime: responseData.responseTime,
        status: 'error',
        payload: data,
        error: responseData.response,
        response: responseData.response,
      });
      return { status: EdenredStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: EdenRedStepEnum.MULTI_VOUCHER,
        error,
        request: { data, headers },
        ...customerData,
      });
      return {
        status: EdenredStatusEnum.TECHNICAL_ERROR,
        errorDetails: { ...error?.response?.data, httpStatus: error?.response?.status || error?.code },
      };
    }
  }

  public async getAuthToken(payload: CustomerVoucherRequestType): Promise<string> {
    let cacheToken = await Cache.get(CacheKeyEnum.EDENRED_AUTH_TOKEN);
    if (!cacheToken) {
      cacheToken = await this.generateAuthToken(payload);
      if (cacheToken.status === EdenredStatusEnum.TECHNICAL_ERROR) {
        throw new Error('Edenred auth token generate failed');
      }
      if (cacheToken.token) {
        await Cache.tags(CacheKeyEnum.EDENRED_AUTH_TOKEN).put(
          CacheKeyEnum.EDENRED_AUTH_TOKEN,
          { token: cacheToken.token },
          CacheDurationEnum.FORTY_FIVE_MIN,
        );
      }
    }
    return cacheToken.token || '';
  }

  public async generateAuthToken(
    customerData: CustomerVoucherRequestType,
  ): Promise<{ token?: string; status: EdenredStatusEnum }> {
    try {
      const step = EdenRedStepEnum.AUTHENTICATION;
      const requestData = this.getAuthRequestDetail();
      const generateAuthToken = new GenerateAuthToken();
      const generateAuthTokenResponse = await generateAuthToken.call(requestData, {}, '');

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.EDENRED,
        request: requestData,
        ...customerData,
        ...generateAuthTokenResponse,
      });

      if (generateAuthTokenResponse.response?.accessToken) {
        MonitoringService.logMetric({
          code: this.getEdenredApiCode(step),
          responseTime: generateAuthTokenResponse.responseTime,
          status: 'success',
          payload: requestData,
          response: generateAuthTokenResponse.response,
        });

        return { token: generateAuthTokenResponse.response.accessToken, status: EdenredStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getEdenredApiCode(step),
        responseTime: generateAuthTokenResponse.responseTime,
        status: 'error',
        payload: requestData,
        error: generateAuthTokenResponse.response,
        response: generateAuthTokenResponse.response,
      });
      return { status: EdenredStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: EdenRedStepEnum.AUTHENTICATION,
        ...customerData,
        error,
        request: '',
      });
      return { status: EdenredStatusEnum.TECHNICAL_ERROR };
    }
  }

  private async storeError({
    error,
    step,
    customerId,
    voucherId,
    transactionId,
    request,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    step: EdenRedStepEnum;
    voucherId: string;
    transactionId: number;
    customerId?: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: any;
  }): Promise<void> {
    const errorCode = error.response?.data?.meta?.messages?.[0]?.code;
    const httpStatus = error.response?.status;

    const errorDetails = error?.response?.data
      ? error.response?.data
      : error.messages && _.isObject(error.messages)
      ? Object.entries(error.messages)
          .map((msg) => msg.join(' - '))
          .join(',')
      : error.messages || error.response?.data?.message || error.message || error;

    MonitoringService.logMetric({
      code: this.getEdenredApiCode(step),
      status: 'error',
      payload: request,
      error,
      response: { error: errorDetails },
    });

    await CustomerRewardsRequestResponseLog.validateCreate({
      customerId,
      voucherId,
      transactionId,
      step,
      httpStatus,
      errorCode,
      voucherPartner: VoucherPartnerEnum.EDENRED,
      errorDetails: { error: errorDetails },
      request,
    });
  }
}

export default new EdenredService();
