import env from '#start/env';
import redis from '@adonisjs/redis/services/main';
import CommonHelper from '#helpers/common';
import GenerateAuthCode, { type GenerateAuthCodeRequestDataType } from '#libraries/qwikcilver/generate_auth_code';
import GenerateAuthToken, { type GenerateAuthTokenRequestDataType } from '#libraries/qwikcilver/generate_auth_token';
import CreateOrder, { type CreateOrderRequestDataType, type CreateOrderResponseType } from '#libraries/qwikcilver/create_order';
import OrderStatus, { type OrderStatusRequestDataType, type OrderStatusResponseType } from '#libraries/qwikcilver/order_status';
import ActivatedCards, {
  type ActivatedCardsRequestDataType,
  type ActivatedCardsResponseType,
} from '#libraries/qwikcilver/activated_cards';
import { QwikCilverResponseStatusEnum, QwikCilverStepEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';
import CustomerRewardsRequestResponseLog from '#models/customer_rewards_request_response_log';
import { MAX_QWIK_CILVER_STATUS_RETRY_COUNT, QWIK_CILVER_STATUS_API_CALL_DELAY } from '#contracts/constants/edenred';

// Faithful port of customer-api's App/Libraries/Qwikcilver/index.ts.
// MonitoringService metric emission is deliberately not ported — deferred the
// same documented way as every other analytics/monitoring side effect
// already left out of this migration. The AdonisJS-v5 tagged Cache addon is
// replaced with a direct Redis SET/GET (same 6-day TTL) since this service
// already has its own Redis connection.
enum QwikCilverStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

const QWIKCILVER_AUTH_TOKEN_CACHE_KEY = 'qwikcilver:auth-token';
const QWIKCILVER_AUTH_TOKEN_CACHE_TTL_SECONDS = 518400;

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

class QwikCilverService {
  public get clientSecretkey(): string {
    return env.get('QWIKCILVER_CONSUMER_SECRET_KEY').release();
  }

  public get clientRequestId(): string {
    return env.get('QWIKCILVER_CONSUMER_CLIENT_ID');
  }

  public get username(): string {
    return env.get('QWIKCILVER_USERNAME');
  }

  public get password(): string {
    return env.get('QWIKCILVER_PASSWORD').release();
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
    const { request, ...customerData } = data;
    const authToken: string = await this.getAuthToken(customerData);
    const voucherAssignment = await this.createQwikCilverOrder(customerData, {
      ...request,
      authToken: authToken || '',
    });
    if (voucherAssignment.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
      if (voucherAssignment?.httpErrorCode === 401 && retryCount === 0) {
        await redis.del(QWIKCILVER_AUTH_TOKEN_CACHE_KEY);
        return this.qwikCilverVoucherAssignment(data, retryCount + 1);
      }
      if (voucherAssignment.httpErrorCode === 'ECONNABORTED') {
        return { success: false };
      }
      throw new Error('QwikCilver voucher assignment failed');
    }
    return { success: true, response: voucherAssignment.response };
  }

  private async getAuthToken(payload: CustomerVoucherRequestType): Promise<string> {
    let token = await redis.get(QWIKCILVER_AUTH_TOKEN_CACHE_KEY);
    if (!token) {
      const authCode = await this.generateAuthCode(payload);
      if (authCode.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
        throw new Error('QwikCilver auth code generate failed');
      }

      const authToken = await this.generateAuthToken(payload, authCode.authorizationCode || '');
      if (authToken.status === QwikCilverStatusEnum.TECHNICAL_ERROR) {
        throw new Error('QwikCilver auth token generate failed');
      }

      if (authToken.token) {
        await redis.set(QWIKCILVER_AUTH_TOKEN_CACHE_KEY, authToken.token, 'EX', QWIKCILVER_AUTH_TOKEN_CACHE_TTL_SECONDS);
      }
      token = authToken.token ?? '';
    }
    return token;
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
        return {
          response: createOrderResponse.response,
          status: QwikCilverStatusEnum.SUCCESS,
        };
      }

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
        return { token: generateAuthTokenResponse.response.token, status: QwikCilverStatusEnum.SUCCESS };
      }

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
        return {
          authorizationCode: generateAuthCodeResponse.response.authorizationCode,
          status: QwikCilverStatusEnum.SUCCESS,
        };
      }

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
        return { response: orderStatusResponse.response, status: QwikCilverStatusEnum.SUCCESS };
      }

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
        return { response: activatedCardsResponse.response, status: QwikCilverStatusEnum.SUCCESS };
      }

      return { status: QwikCilverStatusEnum.TECHNICAL_ERROR };
    } catch (error: any) {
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
    error: any;
    step: QwikCilverStepEnum;
    customerId?: number;
    transactionId?: number;
    voucherId?: string;
    request: any;
  }): Promise<void> {
    const errorDetails = error?.response?.data
      ? error?.response?.data
      : error.messages && typeof error.messages === 'object'
        ? Object.entries(error.messages)
            .map((msg) => (msg as unknown[]).join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await CustomerRewardsRequestResponseLog.create({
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
    await CommonHelper.delay(QWIK_CILVER_STATUS_API_CALL_DELAY);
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
