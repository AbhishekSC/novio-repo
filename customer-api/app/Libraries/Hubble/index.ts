import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import {
  MAX_HUBBLE_STATUS_RETRY_COUNT,
  HUBBLE_STATUS_FIRST_POLL_DELAY,
  HUBBLE_STATUS_API_CALL_DELAY,
} from 'Contracts/constants/Rewards';
import { HubbleStepEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';
import MonitoringService from 'App/Services/MonitoringService';
import Login from './Login';
import CreateOrder, { CreateOrderRequestDataType, CreateOrderResponseType } from './CreateOrder';
import GetOrderStatus, { GetOrderStatusResponseType } from './GetOrderStatus';
import GetOrderByReference, { GetOrderByReferenceResponseType } from './GetOrderByReference';

enum HubbleStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

export enum HubbleOrderStatusEnum {
  SUCCESS = 'SUCCESS',
  PROCESSING = 'PROCESSING',
  FAILED = 'FAILED',
}

export type CustomerVoucherRequestType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
};

export type HubbleVoucherAssignmentRequestType = CustomerVoucherRequestType & {
  request: CreateOrderRequestDataType;
};

const HubbleApiCodeMappings = {
  [HubbleStepEnum.LOGIN]: MonitoringCode.HUBBLE_LOGIN,
  [HubbleStepEnum.CREATE_ORDER]: MonitoringCode.HUBBLE_CREATE_ORDER,
  [HubbleStepEnum.ORDER_STATUS]: MonitoringCode.HUBBLE_ORDER_STATUS,
  [HubbleStepEnum.GET_ORDER_BY_REFERENCE]: MonitoringCode.HUBBLE_GET_ORDER_BY_REFERENCE,
};

class HubbleService {
  public getHubbleApiCode(code: HubbleStepEnum): MonitoringCode {
    return HubbleApiCodeMappings[code];
  }

  public get clientId(): string {
    return Env.get('HUBBLE_CLIENT_ID');
  }

  public get clientSecret(): string {
    return Env.get('HUBBLE_CLIENT_SECRET');
  }

  public async hubbleVoucherAssignment(
    data: HubbleVoucherAssignmentRequestType,
    retryCount = 0,
  ): Promise<{ success: boolean; response?: Partial<CreateOrderResponseType>; referenceConsumed?: boolean }> {
    const { request, ...customerData } = data;
    const authToken = await this.getAuthToken(customerData);
    const voucherAssignment = await this.createHubbleOrder(customerData, { ...request, authToken });

    if (voucherAssignment.status === HubbleStatusEnum.TECHNICAL_ERROR) {
      if (voucherAssignment.httpErrorCode === 401 && retryCount < 3) {
        await Cache.forget(CacheKeyEnum.HUBBLE_AUTH_TOKEN);
        return this.hubbleVoucherAssignment(data, retryCount + 1);
      }
      if (voucherAssignment.httpErrorCode === 'REFERENCE_CONSUMED') {
        return { success: false, referenceConsumed: true };
      }
      if (voucherAssignment.httpErrorCode === 'ECONNABORTED') {
        const referenceCheckResult = await this.getOrderByReference(customerData, request.referenceId, authToken);
        if (referenceCheckResult.status === HubbleStatusEnum.TECHNICAL_ERROR) {
          return { success: false };
        }
        if (referenceCheckResult.response?.status === HubbleOrderStatusEnum.SUCCESS) {
          return { success: true, response: referenceCheckResult.response };
        }
        if (referenceCheckResult.response?.status === HubbleOrderStatusEnum.PROCESSING) {
          const retryResult = await this.retryCheckHubbleStatus(
            referenceCheckResult.response.id ?? '',
            customerData,
            authToken,
          );
          if (retryResult.status === HubbleOrderStatusEnum.SUCCESS) {
            return { success: true, response: { ...referenceCheckResult.response, vouchers: retryResult.vouchers } };
          }
          throw new Error('Hubble order still unresolved after polling');
        }
        return { success: false };
      }
      throw new Error('Hubble voucher assignment failed');
    }

    if (voucherAssignment.response?.status === HubbleOrderStatusEnum.PROCESSING) {
      const hubbleOrderId = voucherAssignment.response.id ?? '';
      const retryResult = await this.retryCheckHubbleStatus(hubbleOrderId, customerData, authToken);
      if (retryResult.status === HubbleOrderStatusEnum.SUCCESS) {
        return { success: true, response: { ...voucherAssignment.response, vouchers: retryResult.vouchers } };
      }
      throw new Error('Hubble order still unresolved after polling');
    }

    if (voucherAssignment.response?.status === HubbleOrderStatusEnum.FAILED) {
      return { success: false, referenceConsumed: true };
    }

    return { success: true, response: voucherAssignment.response };
  }

  public async getAuthToken(customerData: CustomerVoucherRequestType): Promise<string> {
    let cacheToken = await Cache.get(CacheKeyEnum.HUBBLE_AUTH_TOKEN);
    if (!cacheToken) {
      const loginResult = await this.login(customerData);
      if (loginResult.status === HubbleStatusEnum.TECHNICAL_ERROR) {
        throw new Error('Hubble login failed');
      }
      if (loginResult.token) {
        await Cache.tags(CacheKeyEnum.HUBBLE_AUTH_TOKEN).put(
          CacheKeyEnum.HUBBLE_AUTH_TOKEN,
          { token: loginResult.token },
          CacheDurationEnum.FORTY_FIVE_MIN,
        );
      }
      cacheToken = { token: loginResult.token };
    }
    return cacheToken.token || '';
  }

  public async createHubbleOrder(
    customerData: CustomerVoucherRequestType,
    payload: CreateOrderRequestDataType & { authToken: string },
  ): Promise<{
    response?: Partial<CreateOrderResponseType>;
    status: HubbleStatusEnum;
    httpErrorCode?: number | string;
  }> {
    const { authToken, ...data } = payload;
    const step = HubbleStepEnum.CREATE_ORDER;
    try {
      const existingOrder = await this.getOrderByReference(customerData, data.referenceId, authToken);
      if (
        existingOrder.response?.status === HubbleOrderStatusEnum.SUCCESS ||
        existingOrder.response?.status === HubbleOrderStatusEnum.PROCESSING
      ) {
        return {
          response: existingOrder.response as Partial<CreateOrderResponseType>,
          status: HubbleStatusEnum.SUCCESS,
        };
      }
      if (existingOrder.response?.status === HubbleOrderStatusEnum.FAILED) {
        return { status: HubbleStatusEnum.TECHNICAL_ERROR, httpErrorCode: 'REFERENCE_CONSUMED' };
      }

      const createOrder = new CreateOrder();
      const createOrderResponse = await createOrder.call(data, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.HUBBLE,
        ...customerData,
        request: data,
        meta: { hubbleRequestId: createOrderResponse.xRequestId },
        response: createOrderResponse.response,
        responseRaw: createOrderResponse.responseRaw,
        requestRaw: createOrderResponse.requestRaw,
        responseTime: createOrderResponse.responseTime,
      });

      if (createOrderResponse.response) {
        MonitoringService.logMetric({
          code: this.getHubbleApiCode(step),
          responseTime: createOrderResponse.responseTime,
          status: 'success',
          payload: data,
          response: createOrderResponse.response,
        });
        return { response: createOrderResponse.response, status: HubbleStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getHubbleApiCode(step),
        responseTime: createOrderResponse.responseTime,
        status: 'error',
        payload: data,
        error: createOrderResponse.response,
        response: createOrderResponse.response,
      });

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({ ...customerData, step, error, request: data });
      return { status: HubbleStatusEnum.TECHNICAL_ERROR, httpErrorCode: error?.response?.status || error?.code };
    }
  }

  public async getOrderStatus(
    customerData: CustomerVoucherRequestType,
    orderId: string,
    authToken: string,
  ): Promise<{ response?: Partial<GetOrderStatusResponseType>; status: HubbleStatusEnum }> {
    const step = HubbleStepEnum.ORDER_STATUS;
    const data = { orderId };
    try {
      const getOrderStatus = new GetOrderStatus();
      const orderStatusResponse = await getOrderStatus.call(data, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.HUBBLE,
        ...customerData,
        request: data,
        meta: { hubbleRequestId: orderStatusResponse.xRequestId },
        response: orderStatusResponse.response,
        responseRaw: orderStatusResponse.responseRaw,
        requestRaw: orderStatusResponse.requestRaw,
        responseTime: orderStatusResponse.responseTime,
      });

      if (orderStatusResponse.response) {
        MonitoringService.logMetric({
          code: this.getHubbleApiCode(step),
          responseTime: orderStatusResponse.responseTime,
          status: 'success',
          payload: data,
          response: orderStatusResponse.response,
        });
        return { response: orderStatusResponse.response, status: HubbleStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getHubbleApiCode(step),
        responseTime: orderStatusResponse.responseTime,
        status: 'error',
        payload: data,
        error: orderStatusResponse.response,
        response: orderStatusResponse.response,
      });

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({ step, ...customerData, error, request: data });
      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    }
  }

  public async getOrderByReference(
    customerData: CustomerVoucherRequestType,
    referenceId: string,
    authToken: string,
  ): Promise<{ response?: Partial<GetOrderByReferenceResponseType>; status: HubbleStatusEnum }> {
    const step = HubbleStepEnum.GET_ORDER_BY_REFERENCE;
    const data = { referenceId };
    try {
      const getOrderByReference = new GetOrderByReference();
      const orderResponse = await getOrderByReference.call(data, authToken);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.HUBBLE,
        ...customerData,
        request: data,
        meta: { hubbleRequestId: orderResponse.xRequestId },
        response: orderResponse.response,
        responseRaw: orderResponse.responseRaw,
        requestRaw: orderResponse.requestRaw,
        responseTime: orderResponse.responseTime,
      });

      if (orderResponse.response) {
        MonitoringService.logMetric({
          code: this.getHubbleApiCode(step),
          responseTime: orderResponse.responseTime,
          status: 'success',
          payload: data,
          response: orderResponse.response,
        });
        return { response: orderResponse.response, status: HubbleStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getHubbleApiCode(step),
        responseTime: orderResponse.responseTime,
        status: 'error',
        payload: data,
        error: orderResponse.response,
        response: orderResponse.response,
      });

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({ step, ...customerData, error, request: data });
      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    }
  }

  public async retryCheckHubbleStatus(
    hubbleOrderId: string,
    customerData: CustomerVoucherRequestType,
    authToken: string,
    retryCount = 0,
  ): Promise<{ status: HubbleOrderStatusEnum; vouchers?: GetOrderStatusResponseType['vouchers'] }> {
    if (retryCount >= MAX_HUBBLE_STATUS_RETRY_COUNT) {
      return { status: HubbleOrderStatusEnum.FAILED };
    }
    const delay = retryCount === 0 ? HUBBLE_STATUS_FIRST_POLL_DELAY : HUBBLE_STATUS_API_CALL_DELAY;
    await Utils.delay(delay);
    const statusResponse = await this.getOrderStatus(customerData, hubbleOrderId, authToken);
    if (statusResponse.status === HubbleStatusEnum.TECHNICAL_ERROR) {
      throw new Error('Hubble order status API failed');
    }
    const { response } = statusResponse;
    if (response?.status === HubbleOrderStatusEnum.SUCCESS) {
      return { status: HubbleOrderStatusEnum.SUCCESS, vouchers: response.vouchers };
    }
    if (response?.status === HubbleOrderStatusEnum.FAILED) {
      return { status: HubbleOrderStatusEnum.FAILED };
    }
    return this.retryCheckHubbleStatus(hubbleOrderId, customerData, authToken, retryCount + 1);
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
    step: HubbleStepEnum;
    customerId?: number;
    transactionId?: number;
    voucherId?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: any;
  }): Promise<void> {
    const errorDetails = error?.response?.data || error?.message || error;
    MonitoringService.logMetric({
      code: this.getHubbleApiCode(step),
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
      voucherPartner: VoucherPartnerEnum.HUBBLE,
      errorDetails: { error: errorDetails },
      request,
    });
  }

  private async login(customerData: CustomerVoucherRequestType): Promise<{ token?: string; status: HubbleStatusEnum }> {
    const payload = { clientId: this.clientId, clientSecret: this.clientSecret };
    const step = HubbleStepEnum.LOGIN;
    try {
      const login = new Login();
      const loginResponse = await login.call(payload);

      await CustomerRewardsRequestResponseLog.create({
        step,
        voucherPartner: VoucherPartnerEnum.HUBBLE,
        ...customerData,
        request: payload,
        meta: { hubbleRequestId: loginResponse.xRequestId },
        response: loginResponse.response,
        responseRaw: loginResponse.responseRaw,
        requestRaw: loginResponse.requestRaw,
        responseTime: loginResponse.responseTime,
      });

      if (loginResponse.response?.token) {
        MonitoringService.logMetric({
          code: this.getHubbleApiCode(step),
          responseTime: loginResponse.responseTime,
          status: 'success',
          response: loginResponse.response,
        });
        return { token: loginResponse.response.token, status: HubbleStatusEnum.SUCCESS };
      }

      MonitoringService.logMetric({
        code: this.getHubbleApiCode(step),
        responseTime: loginResponse.responseTime,
        status: 'error',
        error: loginResponse.response,
        response: loginResponse.response,
      });

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      MonitoringService.logMetric({
        code: this.getHubbleApiCode(step),
        status: 'error',
        payload,
        error,
        response: { error: error?.message },
      });
      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    }
  }
}

export default new HubbleService();
