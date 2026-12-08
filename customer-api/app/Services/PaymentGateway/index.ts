import PaymentTransaction from 'App/Models/PaymentTransaction';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { InitiateAirpayDataType, InitiateAirpayTransactionResponseType } from 'Contracts/types/Airpay';
import { EnforcePaymentListItemType, InitiatePayUTransactionResponseType } from 'Contracts/types/PayU';
import AirpayService from './AirpayService';
import PayuService from './PayuService';
import { AirpayChmodEnum, AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PRODUCT_AIRPAY_CHMOD_MAP, PRODUCT_PAYU_ENFORCE_PAYMENT_LIST_MAP } from 'Contracts/enums/PaymentGateway';
import AirpayApiService from 'App/Libraries/Airpay';
import PayuApiService from 'App/Libraries/Payu';
import Env from '@ioc:Adonis/Core/Env';
import CounterService from 'App/Services/CounterService';
import Utils from '../../Utils/Utils';
import Customer from 'App/Models/Customer';

export type PaymentMethodResult = {
  chmod?: AirpayChmodEnum;
  enforcePaymentList?: EnforcePaymentListItemType[];
};

export type PaymentInitiateResultType =
  | ({
      paymentGateway: PaymentGatewayEnum.PAYU;
      initiateTransactionData: InitiatePayUTransactionResponseType;
    } & PaymentMethodResult)
  | ({
      paymentGateway: PaymentGatewayEnum.AIRPAY;
      initiateTransactionData: InitiateAirpayTransactionResponseType;
    } & PaymentMethodResult);

export type PaymentGatewayTransactionIdResult = {
  paymentGatewayTransactionId?: string | number;
  airpayId?: number;
};

class PaymentGatewayService {
  public async initiateTransaction(
    transactionData: InitiateAirpayDataType,
    appVersion?: string,
  ): Promise<PaymentInitiateResultType> {
    let paymentGateway = await this.getPaymentGatewayRedirection(transactionData.productType);

    const customer = transactionData?.customer as Customer;
    const customerPreferredGateway = customer?.meta?.paymentGateway as PaymentGatewayEnum;
    if ([PaymentGatewayEnum.AIRPAY, PaymentGatewayEnum.PAYU].includes(customerPreferredGateway)) {
      paymentGateway = customerPreferredGateway;
    }
    if (appVersion && !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.PAYU_ROLLOUT_APP_VERSION)) {
      paymentGateway = PaymentGatewayEnum.AIRPAY;
    }
    const paymentMethod = await this.getPaymentMethod(transactionData.productType, paymentGateway);

    if (paymentGateway === PaymentGatewayEnum.PAYU) {
      return {
        ...paymentMethod,
        paymentGateway: PaymentGatewayEnum.PAYU,
        initiateTransactionData: await PayuService.initiateTransaction(transactionData),
      };
    }

    return {
      ...paymentMethod,
      paymentGateway: PaymentGatewayEnum.AIRPAY,
      initiateTransactionData: await AirpayService.initiateTransaction(transactionData),
    };
  }

  public getTransactionId(body: Record<string, unknown>): number {
    const transactionId = body.transactionId ?? body.airpayTransactionId;
    return Number(transactionId);
  }

  public getOrderId(paymentInitiateResult: PaymentInitiateResultType): string {
    if (paymentInitiateResult.paymentGateway === PaymentGatewayEnum.PAYU) {
      return paymentInitiateResult.initiateTransactionData.transactionId;
    }

    return paymentInitiateResult.initiateTransactionData.data.orderid;
  }

  public async checkPaymentStatus(paymentTransaction: PaymentTransaction): Promise<void> {
    if (paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU) {
      return PayuService.checkPayuStatus(paymentTransaction);
    }

    return AirpayService.checkAirpayStatus(paymentTransaction);
  }

  public getPaymentGatewayTransactionId(paymentTransaction: PaymentTransaction): PaymentGatewayTransactionIdResult {
    let paymentGatewayTransactionId: string | number | undefined;

    if (paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU) {
      paymentGatewayTransactionId =
        paymentTransaction?.meta?.payuCallbackResponse?.mihpayid ||
        paymentTransaction?.meta?.payuVerifyPaymentResponse?.transactionDetails?.[paymentTransaction.orderId]?.mihpayid;
    } else {
      paymentGatewayTransactionId =
        paymentTransaction?.meta?.transactionCallbackResponse?.APTRANSACTIONID ??
        paymentTransaction?.meta?.transactionStatusUpdateResponse?.APTRANSACTIONID;
    }

    if (!paymentGatewayTransactionId) {
      return {};
    }

    return {
      paymentGatewayTransactionId,
      airpayId: paymentGatewayTransactionId as number,
    };
  }

  public async getPaymentMethod(
    productType: AirpayTransactionProductTypeEnum,
    paymentGateway: PaymentGatewayEnum,
  ): Promise<PaymentMethodResult> {
    if (paymentGateway === PaymentGatewayEnum.PAYU) {
      return {
        enforcePaymentList: PRODUCT_PAYU_ENFORCE_PAYMENT_LIST_MAP[productType],
      };
    }

    return {
      chmod: PRODUCT_AIRPAY_CHMOD_MAP[productType],
    };
  }

  public async initiateTransactionRefund(
    customerId: number,
    paymentTransaction: PaymentTransaction,
    refundAmount?: number,
  ): Promise<{ isRefundSuccess?: boolean; responseData?: unknown }> {
    if (paymentTransaction.paymentGateway === PaymentGatewayEnum.AIRPAY) {
      return AirpayApiService.initiateTransactionRefund(customerId, paymentTransaction, refundAmount);
    }

    return PayuApiService.initiateTransactionRefund(paymentTransaction, refundAmount);
  }

  private getPayuRedirectionPercentage(productType: AirpayTransactionProductTypeEnum): number {
    const envMap: Partial<Record<AirpayTransactionProductTypeEnum, string>> = {
      [AirpayTransactionProductTypeEnum.NOVIO_SCORE]: 'PAYU_NOVIO_SCORE_REDIRECTION_PERCENT',
      [AirpayTransactionProductTypeEnum.REWARD]: 'PAYU_REWARDS_REDIRECTION_PERCENT',
      [AirpayTransactionProductTypeEnum.FLIGHT_BOOKING]: 'PAYU_FLIGHT_BOOKING_REDIRECTION_PERCENT',
    };

    const envName = envMap[productType];
    return envName ? Number(Env.get(envName, 5)) : 0;
  }

  public async getPaymentGatewayRedirection(
    productType: AirpayTransactionProductTypeEnum,
  ): Promise<PaymentGatewayEnum> {
    const payuPercent = this.getPayuRedirectionPercentage(productType);

    if (!payuPercent || payuPercent <= 0) {
      return PaymentGatewayEnum.AIRPAY;
    }

    if (payuPercent >= 100) {
      return PaymentGatewayEnum.PAYU;
    }

    const meta = { type: 'PAYMENT_GATEWAY_REDIRECTION_COUNTER', productType };
    let counter = await CounterService.get(meta);

    const position = counter % 100;

    counter += 1;
    await CounterService.set(meta, counter);

    return position < payuPercent ? PaymentGatewayEnum.PAYU : PaymentGatewayEnum.AIRPAY;
  }
}

export default new PaymentGatewayService();
