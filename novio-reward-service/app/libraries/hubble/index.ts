import env from '#start/env';
import redis from '@adonisjs/redis/services/main';
import CommonHelper from '#helpers/common';
import {
  MAX_HUBBLE_STATUS_RETRY_COUNT,
  HUBBLE_STATUS_FIRST_POLL_DELAY,
  HUBBLE_STATUS_API_CALL_DELAY,
} from '#contracts/constants/edenred';
import { HubbleStepEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';
import CustomerRewardsRequestResponseLog from '#models/customer_rewards_request_response_log';
import Login from '#libraries/hubble/login';
import CreateOrder, {
  type CreateOrderRequestDataType,
  type CreateOrderResponseType,
} from '#libraries/hubble/create_order';
import GetOrderStatus, { type GetOrderStatusResponseType } from '#libraries/hubble/get_order_status';
import GetOrderByReference, { type GetOrderByReferenceResponseType } from '#libraries/hubble/get_order_by_reference';

// Faithful port of customer-api's App/Libraries/Hubble/index.ts. MonitoringService
// metric emission is deliberately not ported — deferred the same documented way as
// the EdenRed/QwikCilver ports. The AdonisJS-v5 tagged Cache addon is replaced with
// a direct Redis SET/GET (same 45-minute TTL) since this service already has its
// own Redis connection.
enum HubbleStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

export enum HubbleOrderStatusEnum {
  SUCCESS = 'SUCCESS',
  PROCESSING = 'PROCESSING',
  FAILED = 'FAILED',
}

const HUBBLE_AUTH_TOKEN_CACHE_KEY = 'hubble:auth-token';
const HUBBLE_AUTH_TOKEN_CACHE_TTL_SECONDS = 2700;

export type CustomerVoucherRequestType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
};

export type HubbleVoucherAssignmentRequestType = CustomerVoucherRequestType & {
  request: CreateOrderRequestDataType;
};

class HubbleService {
  public get clientId(): string {
    return env.get('HUBBLE_CLIENT_ID');
  }

  public get clientSecret(): string {
    return env.get('HUBBLE_CLIENT_SECRET').release();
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
        await redis.del(HUBBLE_AUTH_TOKEN_CACHE_KEY);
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
    let token = await redis.get(HUBBLE_AUTH_TOKEN_CACHE_KEY);
    if (!token) {
      const loginResult = await this.login(customerData);
      if (loginResult.status === HubbleStatusEnum.TECHNICAL_ERROR) {
        throw new Error('Hubble login failed');
      }
      if (loginResult.token) {
        await redis.set(HUBBLE_AUTH_TOKEN_CACHE_KEY, loginResult.token, 'EX', HUBBLE_AUTH_TOKEN_CACHE_TTL_SECONDS);
      }
      token = loginResult.token ?? '';
    }
    return token;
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
        return { response: createOrderResponse.response, status: HubbleStatusEnum.SUCCESS };
      }

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
        return { response: orderStatusResponse.response, status: HubbleStatusEnum.SUCCESS };
      }

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
        return { response: orderResponse.response, status: HubbleStatusEnum.SUCCESS };
      }

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
    await CommonHelper.delay(delay);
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
    error: any;
    step: HubbleStepEnum;
    customerId?: number;
    transactionId?: number;
    voucherId?: string;
    request: any;
  }): Promise<void> {
    const errorDetails = error?.response?.data || error?.message || error;
    await CustomerRewardsRequestResponseLog.create({
      customerId,
      transactionId,
      voucherId,
      step,
      voucherPartner: VoucherPartnerEnum.HUBBLE,
      errorDetails: { error: errorDetails },
      request,
    });
  }

  private async login(
    customerData: CustomerVoucherRequestType,
  ): Promise<{ token?: string; status: HubbleStatusEnum }> {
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
        return { token: loginResponse.response.token, status: HubbleStatusEnum.SUCCESS };
      }

      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    } catch {
      return { status: HubbleStatusEnum.TECHNICAL_ERROR };
    }
  }
}

export default new HubbleService();
