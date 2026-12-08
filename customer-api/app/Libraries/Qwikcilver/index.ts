import Env from '@ioc:Adonis/Core/Env';
import _ from 'lodash';
import GenerateAuthCode, { GenerateAuthCodeRequestDataType } from './GenerateAuthCode';
import GenerateAuthToken, { GenerateAuthTokenRequestDataType } from './GenerateAuthToken';
import CreateOrder, { CreateOrderRequestDataType, CreateOrderResponseType } from './CreateOrder';
import OrderStatus, { OrderStatusRequestDataType, OrderStatusResponseType } from './OrderStatus';
import ActivatedCards, { ActivatedCardsRequestDataType, ActivatedCardsResponseType } from './ActivatedCards';
import { QwikCilverResponseStatusEnum, QwikCilverStepEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import Utils from 'App/Utils/Utils';
import { MAX_QWIK_CILVER_STATUS_RETRY_COUNT, QWIK_CILVER_STATUS_API_CALL_DELAY } from 'Contracts/constants/Rewards';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';

enum QwikCilverStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

export type QwikCilverVoucherAssignmentRequestType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
  request: CreateOrderRequestDataType;
};

export type CustomerVoucherRequestType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
};

const QwikCilverApiCodeMappings = {
  [QwikCilverStepEnum.GENERATE_AUTH_CODE]: MonitoringCode.QWIKCILVER_GENERATE_AUTH_CODE,
  [QwikCilverStepEnum.GENERATE_BEARER_TOKEN]: MonitoringCode.QWIKCILVER_GENERATE_BEARER_TOKEN,
  [QwikCilverStepEnum.CREATE_ORDER]: MonitoringCode.QWIKCILVER_CREATE_ORDER,
  [QwikCilverStepEnum.ORDER_STATUS]: MonitoringCode.QWIKCILVER_ORDER_STATUS,
  [QwikCilverStepEnum.ACTIVATED_CARDS]: MonitoringCode.QWIKCILVER_ACTIVATED_CARDS,
};

class QwikCilverService {
  public getQwikCilverApiCode(code: QwikCilverStepEnum): MonitoringCode {
    return QwikCilverApiCodeMappings[code];
  }

  public get clientSecretkey(): string {
    return Env.get('QWIKCILVER_CONSUMER_SECRET_KEY');
  }

  public get clientRequestId(): string {
    return Env.get('QWIKCILVER_CONSUMER_CLIENT_ID');
  }

  public get username(): string {
    return Env.get('QWIKCILVER_USERNAME');
  }

  public get password(): string {
    return Env.get('QWIKCILVER_PASSWORD');
  }

  private getAuthCodeRequestDetails(): GenerateAuthCodeRequestDataType {
    return {
      clientId: this.clientRequestId,
      username: this.username,
      password: this.password,
    };
  }

  public async qwikCilverVoucherAssignment(
    data: QwikCilverVoucherAssignmentRequestType,
    retryCount = 0,
  ): Promise<{ success: boolean; response?: Partial<CreateOrderResponseType> | undefined }> {
    try {
      const { request, ...customerData } = data;
      const authToken: string = await this.getAuthToken(customerData);
      const voucherAssignment = await this.createQwikCilverOrder(customerData, {
        ...request,
        authToken: authToken || '',
      });
      if (voucherAssignment.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
        if (voucherAssignment?.httpErrorCode === 401 && retryCount === 0) {
          await Cache.forget(CacheKeyEnum.QWIKCILVER_AUTH_TOKEN);
          return this.qwikCilverVoucherAssignment(data, retryCount + 1);
        }
        if (voucherAssignment.httpErrorCode === 'ECONNABORTED') {
          return { success: false };
        }
        throw new Error('QwikCilver voucher assignment failed');
      }
      return { success: true, response: voucherAssignment.response };
    } catch (error) {
      throw error;
    }
  }

  private async getAuthToken(payload: CustomerVoucherRequestType): Promise<string> {
    let cacheToken = await Cache.get(CacheKeyEnum.QWIKCILVER_AUTH_TOKEN);
    if (!cacheToken) {
      const authCode = await this.generateAuthCode(payload);
      if (authCode.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
        throw new Error('QwikCilver auth code generate failed');
      }

      cacheToken = await this.generateAuthToken(payload, authCode.authorizationCode || '');
      if (cacheToken.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
        throw new Error('QwikCilver auth token generate failed');
      }

      if (cacheToken.token) {
        await Cache.tags(CacheKeyEnum.QWIKCILVER_AUTH_TOKEN).put(
          CacheKeyEnum.QWIKCILVER_AUTH_TOKEN,
          { token: cacheToken.token },
          CacheDurationEnum.SIX_DAYS,
        );
      }
    }
    return cacheToken.token || '';
  }

  public async createQwikCilverOrder(
    customerData: CustomerVoucherRequestType,
    payload: CreateOrderRequestDataType & { authToken: string },
  ): Promise<{
    response?: Partial<CreateOrderResponseType>;
    status: QwikCilverStatusEnum;
    httpErrorCode?: number | string;
  }> {
    const { authToken, ...data } = payload;
    const step = QwikCilverStepEnum.CREATE_ORDER;
    try {
      const createOrder = new CreateOrder();
      const createOrderResponse = await createOrder.call(data, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        ...customerData,
        voucherPartner: VoucherPartnerEnum.QWIKCILVER,
        request: payload,
        ...createOrderResponse,
      });
      if (createOrderResponse.response) {
        MonitoringService.logMetric({
          code: this.getQwikCilverApiCode(step),
          responseTime: createOrderResponse.responseTime,
          status: 'success',
          payload: data,
          response: createOrderResponse.response,
        });

        return {
          response: createOrderResponse.response,
          status: QwikCilverStatusEnum.SUCCESS,
        };
      }

      MonitoringService.logMetric({
        code: this.getQwikCilverApiCode(step),
        responseTime: createOrderResponse.responseTime,
        status: 'error',
        payload: data,
        error: createOrderResponse.response,
        response: createOrderResponse.response,
      });

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        ...customerData,
        step: QwikCilverStepEnum.CREATE_ORDER,
        error,
        request: data,
      });
      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR, httpErrorCode: error?.response?.status || error?.code };
    }
  }

  public async generateAuthToken(
    customerData: CustomerVoucherRequestType,
    authorizationCode: string,
  ): Promise<{ token?: string; status: QwikCilverStatusEnum }> {
    const payload: GenerateAuthTokenRequestDataType = {
      clientId: this.clientRequestId,
      clientSecret: this.clientSecretkey,
      authorizationCode,
    };

    const step = QwikCilverStepEnum.GENERATE_BEARER_TOKEN;
    try {
      const generateAuthToken = new GenerateAuthToken();
      const generateAuthTokenResponse = await generateAuthToken.call(payload);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.QWIKCILVER,
        ...customerData,
        request: payload,
        ...generateAuthTokenResponse,
      });

      if (generateAuthTokenResponse.response?.token) {
        MonitoringService.logMetric({
          code: this.getQwikCilverApiCode(step),
          responseTime: generateAuthTokenResponse.responseTime,
          status: 'success',
          response: generateAuthTokenResponse.response,
        });

        return { token: generateAuthTokenResponse.response.token, status: QwikCilverStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getQwikCilverApiCode(step),
        responseTime: generateAuthTokenResponse.responseTime,
        status: 'error',
        error: generateAuthTokenResponse.response,
        response: generateAuthTokenResponse.response,
      });

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: QwikCilverStepEnum.GENERATE_BEARER_TOKEN,
        ...customerData,
        error,
        request: payload,
      });
      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    }
  }

  public async generateAuthCode(
    customerData: CustomerVoucherRequestType,
  ): Promise<{ authorizationCode?: string; status: QwikCilverStatusEnum }> {
    const payload = this.getAuthCodeRequestDetails();
    const step = QwikCilverStepEnum.GENERATE_AUTH_CODE;
    try {
      const generateAuthCode = new GenerateAuthCode();
      const generateAuthCodeResponse = await generateAuthCode.call(payload);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.QWIKCILVER,
        ...customerData,
        request: payload,
        ...generateAuthCodeResponse,
      });

      if (generateAuthCodeResponse.response?.authorizationCode) {
        MonitoringService.logMetric({
          code: this.getQwikCilverApiCode(step),
          responseTime: generateAuthCodeResponse.responseTime,
          status: 'success',
          response: generateAuthCodeResponse.response,
        });

        return {
          authorizationCode: generateAuthCodeResponse.response.authorizationCode,
          status: QwikCilverStatusEnum.SUCCESS,
        };
      }

      MonitoringService.logMetric({
        code: this.getQwikCilverApiCode(step),
        responseTime: generateAuthCodeResponse.responseTime,
        status: 'error',
        error: generateAuthCodeResponse.response,
        response: generateAuthCodeResponse.response,
      });

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: QwikCilverStepEnum.GENERATE_AUTH_CODE,
        ...customerData,
        error,
        request: payload,
      });
      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    }
  }

  public async getOrderStatus(
    customerData: CustomerVoucherRequestType,
    data: OrderStatusRequestDataType,
  ): Promise<{ response?: Partial<OrderStatusResponseType>; status: QwikCilverStatusEnum }> {
    const step = QwikCilverStepEnum.ORDER_STATUS;
    try {
      const authToken = await this.getAuthToken(customerData);
      const orderStatus = new OrderStatus();
      const orderStatusResponse = await orderStatus.call(data, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.QWIKCILVER,
        ...customerData,
        request: data,
        ...orderStatusResponse,
      });

      if (orderStatusResponse.response) {
        MonitoringService.logMetric({
          code: this.getQwikCilverApiCode(step),
          responseTime: orderStatusResponse.responseTime,
          status: 'success',
          payload: data,
          response: orderStatusResponse.response,
        });

        return { response: orderStatusResponse.response, status: QwikCilverStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getQwikCilverApiCode(step),
        responseTime: orderStatusResponse.responseTime,
        status: 'error',
        payload: data,
        error: orderStatusResponse.response,
        response: orderStatusResponse.response,
      });

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: QwikCilverStepEnum.ORDER_STATUS,
        ...customerData,
        error,
        request: data,
      });
      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    }
  }

  public async activatedCards(
    customerData: CustomerVoucherRequestType,
    data: ActivatedCardsRequestDataType,
  ): Promise<{ response?: Partial<ActivatedCardsResponseType>; status: QwikCilverStatusEnum }> {
    const step = QwikCilverStepEnum.ACTIVATED_CARDS;
    try {
      const authToken = await this.getAuthToken(customerData);
      const activatedCards = new ActivatedCards();
      const activatedCardsResponse = await activatedCards.call(data, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.QWIKCILVER,
        ...customerData,
        request: data,
        ...activatedCardsResponse,
      });

      if (activatedCardsResponse.response) {
        MonitoringService.logMetric({
          code: this.getQwikCilverApiCode(step),
          responseTime: activatedCardsResponse.responseTime,
          status: 'success',
          payload: data,
          response: activatedCardsResponse.response,
        });

        return { response: activatedCardsResponse.response, status: QwikCilverStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getQwikCilverApiCode(step),
        responseTime: activatedCardsResponse.responseTime,
        status: 'error',
        payload: data,
        error: activatedCardsResponse.response,
        response: activatedCardsResponse.response,
      });

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step: QwikCilverStepEnum.ACTIVATED_CARDS,
        ...customerData,
        error,
        request: data,
      });
      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    }
  }

  private async storeError({
    error,
    step,
    customerId,
    transactionId,
    voucherId,
    request,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    step: QwikCilverStepEnum;
    customerId?: number;
    transactionId?: number;
    voucherId?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: any;
  }): Promise<void> {
    const errorDetails = error?.response?.data
      ? error?.response?.data
      : error.messages && _.isObject(error.messages)
      ? Object.entries(error.messages)
          .map((msg) => msg.join(' - '))
          .join(',')
      : error.messages || error.message || error;

    MonitoringService.logMetric({
      code: this.getQwikCilverApiCode(step),
      status: 'error',
      payload: request,
      error,
      response: { error: errorDetails },
    });

    await CustomerRewardsRequestResponseLog.validateCreate({
      customerId,
      transactionId,
      voucherId,
      step,
      voucherPartner: VoucherPartnerEnum.QWIKCILVER,
      errorDetails: { error: errorDetails },
      request,
    });
  }

  public async retryCheckQwikCilverStatus(
    referenceNo: string,
    payload: CustomerVoucherRequestType,
    retryCount = 0,
  ): Promise<{ status: QwikCilverResponseStatusEnum; orderId?: string }> {
    if (retryCount >= MAX_QWIK_CILVER_STATUS_RETRY_COUNT) {
      return { status: QwikCilverResponseStatusEnum.FAILED };
    }
    await Utils.delay(QWIK_CILVER_STATUS_API_CALL_DELAY);
    const statusResponse = await this.getOrderStatus(payload, { referenceNo });
    if (statusResponse.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
      throw new Error('QwikCilver status API failed');
    }
    const { response } = statusResponse;
    if (response?.status === QwikCilverResponseStatusEnum.COMPLETE) {
      return { status: QwikCilverResponseStatusEnum.COMPLETE, orderId: response.orderId };
    }

    return this.retryCheckQwikCilverStatus(referenceNo, payload, retryCount + 1);
  }
}

export default new QwikCilverService();
