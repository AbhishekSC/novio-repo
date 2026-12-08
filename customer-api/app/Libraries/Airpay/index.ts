import _ from 'lodash';
import Config from '@ioc:Adonis/Core/Config';

import { AirpayApiConfig, AirpayStepEnum } from './contracts';
import InitiateRefundApiService, {
  InitiateRefundRequestDataType,
  InitiateRefundResponseDataType,
} from './InitiateRefund';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import crypto from 'crypto';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import { DateTime } from 'luxon';
import OrderConfirmationApiService, {
  OrderConfirmationRequestDataType,
  OrderConfirmationResponseDataType,
} from './OrderConfirmation';
import FormData from 'form-data';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';

class AirpayApiService {
  private getAirpayApiCode(step: AirpayStepEnum): MonitoringCode {
    const AirpayApiCodeMappings = {
      [AirpayStepEnum.INITIATE_REFUND]: MonitoringCode.AIRPAY_INITIATE_REFUND,
      [AirpayStepEnum.ORDER_CONFIRMATION]: MonitoringCode.AIRPAY_ORDER_CONFIRMATION,
    };
    return AirpayApiCodeMappings[step];
  }

  private get config(): AirpayApiConfig {
    return Config.get('airpay');
  }

  public async initiateTransactionRefund(
    customerId: number,
    paymentTransaction: PaymentTransaction,
    refundAmount?: number, // Optional: for partial refunds. If not provided, refunds full amount
  ): Promise<{ isRefundSuccess?: boolean; responseData?: Partial<InitiateRefundResponseDataType> }> {
    const airpayId =
      paymentTransaction.meta?.transactionCallbackResponse?.APTRANSACTIONID?.toString() ??
      paymentTransaction.meta?.transactionStatusUpdateResponse?.APTRANSACTIONID?.toString();

    if (!airpayId) {
      return {};
    }

    const step = AirpayStepEnum.INITIATE_REFUND;
    const mode = 'refund';
    const airpayUserData = this.config.username + ':|:' + this.config.password;

    // Use provided refundAmount for partial refunds, otherwise refund full transaction amount
    const amountToRefund = refundAmount ?? paymentTransaction.amount;

    // SAFETY: Validate refund amount to prevent over-refunding
    if (amountToRefund <= 0) {
      throw new Error(`Invalid refund amount: ${amountToRefund}. Amount must be greater than 0.`);
    }

    if (amountToRefund > paymentTransaction.amount) {
      throw new Error(
        `Refund amount ${amountToRefund} exceeds original transaction amount ${paymentTransaction.amount}. Cannot over-refund.`,
      );
    }

    const transactions = [
      {
        amount: amountToRefund.toString(),
        processor_id: airpayId,
      },
    ];

    const privateKey = crypto
      .createHash('sha256')
      .update(this.config.secret + '@' + airpayUserData)
      .digest('hex');

    const keySha256 = crypto
      .createHash('sha256')
      .update(this.config.username + '~:~' + this.config.password)
      .digest('hex');

    const allData = `${this.config.merchantId}${mode}${JSON.stringify(transactions)}${DateTime.now().toFormat(
      'yyyy-MM-dd',
    )}`;

    const checksum = crypto
      .createHash('sha256')
      .update(keySha256 + '@' + allData)
      .digest('hex');

    const request: InitiateRefundRequestDataType = {
      merchantId: this.config.merchantId,
      privateKey,
      mode,
      checksum,
      transactions,
    };

    try {
      const initiateRefundService = new InitiateRefundApiService();
      const hrStart = process.hrtime.bigint();
      const initiateRefundResponse = await initiateRefundService.call(request);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await PaymentRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        transactionId: paymentTransaction.id,
        paymentGateway: PaymentGatewayEnum.AIRPAY,
        ...initiateRefundResponse,
        responseTime,
      });
      const isRefundSuccess = this.getRefundStatus(airpayId, initiateRefundResponse.response);

      if (isRefundSuccess) {
        MonitoringService.logMetric({
          code: this.getAirpayApiCode(step),
          responseTime,
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            merchantId: this.config.merchantId,
            mode,
            amountToRefund,
          },
          response: initiateRefundResponse.response,
          status: 'success',
        });
      } else {
        MonitoringService.logMetric({
          code: this.getAirpayApiCode(step),
          responseTime,
          status: 'error',
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            merchantId: this.config.merchantId,
            mode,
            amountToRefund,
          },
          error: initiateRefundResponse.response,
          response: initiateRefundResponse.response,
        });
      }

      return {
        isRefundSuccess,
        responseData: initiateRefundResponse.response,
      };
    } catch (error) {
      await this.storeError({
        customerId,
        transactionId: paymentTransaction.id,
        step,
        request,
        error,
      });
      return {
        isRefundSuccess: false,
        responseData: undefined,
      };
    }
  }

  public getRefundStatus(
    airpayId: string,
    response: Partial<InitiateRefundResponseDataType> | null | undefined,
  ): boolean {
    const transaction = response?.transactions?.find((transaction) => {
      transaction.airpayid === airpayId;
    });

    return transaction?.success === 'true' || false;
  }

  public async orderConfirmation(
    customerId: number,
    paymentTransaction: PaymentTransaction,
  ): Promise<{ response?: Partial<OrderConfirmationResponseDataType>; isSuccessful: boolean }> {
    const step = AirpayStepEnum.ORDER_CONFIRMATION;

    const airpayUserData = this.config.username + ':|:' + this.config.password;

    const privateKey = crypto
      .createHash('sha256')
      .update(this.config.secret + '@' + airpayUserData)
      .digest('hex');

    const keySha256 = crypto
      .createHash('sha256')
      .update(this.config.username + '~:~' + this.config.password)
      .digest('hex');

    const allData = `${this.config.merchantId}${paymentTransaction.orderId}${DateTime.now().toFormat('yyyy-MM-dd')}`;

    const checksum = crypto
      .createHash('sha256')
      .update(keySha256 + '@' + allData)
      .digest('hex');

    const request: OrderConfirmationRequestDataType = {
      merchantId: this.config.merchantId,
      merchantTransactionId: paymentTransaction.orderId,
      privateKey,
      checksum,
    };

    const form = new FormData();
    form.append('merchant_id', request.merchantId);
    form.append('merchant_txn_id', request.merchantTransactionId);
    form.append('private_key', request.privateKey);
    form.append('checksum', request.checksum);

    try {
      const orderConfirmationService = new OrderConfirmationApiService();
      const hrStart = process.hrtime.bigint();
      const orderConfirmationResponse = await orderConfirmationService.call(request, form);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await PaymentRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        transactionId: paymentTransaction.id,
        paymentGateway: PaymentGatewayEnum.AIRPAY,
        ...orderConfirmationResponse,
        responseTime,
      });
      if (orderConfirmationResponse?.response?.TRANSACTIONID) {
        MonitoringService.logMetric({
          code: this.getAirpayApiCode(step),
          responseTime,
          status: 'success',
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            merchantId: this.config.merchantId,
            merchantTransactionId: paymentTransaction.orderId,
          },
          response: orderConfirmationResponse.response,
        });
      } else {
        MonitoringService.logMetric({
          code: this.getAirpayApiCode(step),
          responseTime,
          status: 'error',
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            merchantId: this.config.merchantId,
            merchantTransactionId: paymentTransaction.orderId,
          },
          error: orderConfirmationResponse.response,
          response: orderConfirmationResponse.response,
        });
      }

      return {
        response: orderConfirmationResponse.response,
        isSuccessful: !!orderConfirmationResponse.response?.TRANSACTIONID,
      };
    } catch (error) {
      await this.storeError({
        customerId,
        transactionId: paymentTransaction.id,
        step,
        request,
        error,
      });

      return {
        isSuccessful: false,
      };
    }
  }

  private async storeError({
    customerId,
    transactionId,
    error,
    step,
    request,
  }: {
    customerId?: number;
    transactionId?: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    step: AirpayStepEnum;
    request: Record<string, unknown>;
  }): Promise<void> {
    const message = error?.response?.data
      ? error.response?.data
      : error.messages && _.isObject(error.messages)
      ? Object.entries(error.messages)
          .map((msg) => msg.join(' - '))
          .join(',')
      : error.messages || error.response?.data?.message || error.message || error;

    const code = this.getAirpayApiCode(step);
    MonitoringService.logMetric({
      code,
      status: 'error',
      payload: { customerId, transactionId },
      error,
      response: { error: message },
    });

    await PaymentRequestResponseLog.validateCreate({
      customerId,
      transactionId,
      step,
      request,
      paymentGateway: PaymentGatewayEnum.AIRPAY,
      response: { error: message },
    });
  }
}

export default new AirpayApiService();
