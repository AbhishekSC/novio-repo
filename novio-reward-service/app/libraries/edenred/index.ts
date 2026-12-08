import crypto from 'node:crypto';
import env from '#start/env';
import redis from '@adonisjs/redis/services/main';
import CommonHelper from '#helpers/common';
import GenerateAuthToken, { type GenerateAuthTokenRequestDataType } from '#libraries/edenred/generate_auth_token';
import EdenredVoucher, { type VoucherRequestDataType, type VoucherResponseType } from '#libraries/edenred/voucher';
import { EdenRedStepEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';
import { EdenRedErrorCategoryEnum, type EdenRedErrorCodeEnum } from '#contracts/enums/edenred';
import { EdenRedErrorCodeMapping } from '#contracts/constants/edenred';
import CustomerRewardsRequestResponseLog from '#models/customer_rewards_request_response_log';

// Faithful port of customer-api's App/Libraries/Edenred/index.ts. MonitoringService
// metric emission is deliberately not ported — deferred the same documented way as
// the other analytics/monitoring side effects already left out of this migration.
// The AdonisJS-v5 tagged Cache addon is replaced with a direct Redis SET/GET (same
// 45-minute TTL) since this service already has its own Redis connection.
export enum EdenredStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
  FAILED = 'FAILED',
}

const EDENRED_AUTH_TOKEN_CACHE_KEY = 'edenred:auth-token';
const EDENRED_AUTH_TOKEN_CACHE_TTL_SECONDS = 2700;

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

class EdenredService {
  public get edenredXClientId(): string {
    return env.get('EDENRED_X_CLIENT_ID');
  }

  public get edenredXClientSecret(): string {
    return env.get('EDENRED_X_CLIENT_SECRET').release();
  }

  public get clientId(): string {
    return env.get('EDENRED_CLIENT_ID');
  }

  public get clientSecret(): string {
    return env.get('EDENRED_CLIENT_SECRET').release();
  }

  public get clientGrantType(): string {
    return env.get('EDENRED_GRANT_TYPE');
  }

  public get clientScope(): string {
    return env.get('EDENRED_SCOPE');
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
      await CommonHelper.delay(45000);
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
    } catch {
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
        await redis.del(EDENRED_AUTH_TOKEN_CACHE_KEY);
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
        request: { data, headers },
        ...customerData,
        ...responseData,
      });

      const response = responseData.response;
      if (response && response.data && response.meta) {
        return {
          response: { data: response.data, meta: response.meta },
          status: EdenredStatusEnum.SUCCESS,
        };
      }

      return { status: EdenredStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: EdenRedStepEnum.MULTI_VOUCHER,
        error,
        request: { data, headers },
        ...customerData,
      });
      const err = error as any;
      return {
        status: EdenredStatusEnum.TECHNICAL_ERROR,
        errorDetails: { ...err?.response?.data, httpStatus: err?.response?.status || err?.code },
      };
    }
  }

  public async getAuthToken(payload: CustomerVoucherRequestType): Promise<string> {
    let token = await redis.get(EDENRED_AUTH_TOKEN_CACHE_KEY);
    if (!token) {
      const authResult = await this.generateAuthToken(payload);
      if (authResult.status === EdenredStatusEnum.TECHNICAL_ERROR) {
        throw new Error('Edenred auth token generate failed');
      }
      if (authResult.token) {
        await redis.set(EDENRED_AUTH_TOKEN_CACHE_KEY, authResult.token, 'EX', EDENRED_AUTH_TOKEN_CACHE_TTL_SECONDS);
      }
      token = authResult.token ?? '';
    }
    return token;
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
        return { token: generateAuthTokenResponse.response.accessToken, status: EdenredStatusEnum.SUCCESS };
      }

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
    error: any;
    step: EdenRedStepEnum;
    voucherId: string;
    transactionId: number;
    customerId?: number;
    request: any;
  }): Promise<void> {
    const errorCode = error.response?.data?.meta?.messages?.[0]?.code;
    const httpStatus = error.response?.status;

    const errorDetails = error?.response?.data
      ? error.response?.data
      : error.messages && typeof error.messages === 'object'
        ? Object.entries(error.messages)
            .map((msg) => (msg as unknown[]).join(' - '))
            .join(',')
        : error.messages || error.response?.data?.message || error.message || error;

    await CustomerRewardsRequestResponseLog.create({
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
