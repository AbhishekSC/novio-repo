import _ from 'lodash';
import Config from '@ioc:Adonis/Core/Config';
import crypto from 'crypto';
import Utils from 'App/Utils/Utils';

import { PayuApiConfig, PayuApiCommandEnum, PayuStepEnum } from './contracts';
import InitiateRefundApiService, {
  InitiateRefundRequestDataType,
  InitiateRefundResponseDataType,
} from './InitiateRefund';
import VerifyPaymentApiService, { VerifyPaymentRequestDataType, VerifyPaymentResponseDataType } from './VerifyPayment';
import CheckRefundStatusApiService, {
  CheckRefundStatusRequestDataType,
  CheckRefundStatusResponseDataType,
} from './CheckRefundStatus';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentRequestResponseLog from '../../Models/PaymentRequestResponseLog';
import { PaymentGatewayEnum } from '../../../contracts/enums/OnArrival';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from '../../Services/MonitoringService';
import Env from '@ioc:Adonis/Core/Env';

class PayuApiService {
  private getPayuApiCode(step: PayuStepEnum): MonitoringCode {
    const PayuApiCodeMappings = {
      [PayuStepEnum.INITIATE_REFUND]: MonitoringCode.PAYU_INITIATE_REFUND,
      [PayuStepEnum.VERIFY_PAYMENT]: MonitoringCode.PAYU_VERIFY_PAYMENT,
      [PayuStepEnum.CHECK_REFUND_STATUS]: MonitoringCode.PAYU_CHECK_REFUND_STATUS,
      [PayuStepEnum.PAYU_CALLBACK_RESPONSE]: MonitoringCode.PAYU_CALLBACK_RESPONSE,
    };
    return PayuApiCodeMappings[step];
  }

  private get config(): PayuApiConfig {
    return Config.get('payu');
  }

  private getCallbackUrl(): string {
    return Utils.isProduction() ? 'https://api.novio.in/payu/webhook' : `${Env.get('DEV_URL')}/payu/webhook`;
  }

  public generateApiHash(command: PayuApiCommandEnum, var1: string): string {
    const hashString = `${this.config.key}|${command}|${var1}|${this.config.salt}`;
    return crypto.createHash('sha512').update(hashString).digest('hex').toLowerCase();
  }

  private generateRefundToken(): string {
    return Utils.uniqueString().slice(0, 23);
  }

  public async verifyPayment(
    paymentTransaction: PaymentTransaction,
  ): Promise<{ response?: Partial<VerifyPaymentResponseDataType>; isSuccessful: boolean; isRequestFailed?: boolean }> {
    const hash = this.generateApiHash(PayuApiCommandEnum.VERIFY_PAYMENT, paymentTransaction.orderId);
    const step = PayuStepEnum.VERIFY_PAYMENT;
    const customerId = paymentTransaction.customerId;
    const request: VerifyPaymentRequestDataType = {
      key: this.config.key,
      command: PayuApiCommandEnum.VERIFY_PAYMENT,
      var1: paymentTransaction.orderId,
      hash,
    };

    try {
      const verifyPaymentService = new VerifyPaymentApiService();
      const hrStart = process.hrtime.bigint();
      const verifyPaymentResponse = await verifyPaymentService.call(request);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await PaymentRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        transactionId: paymentTransaction.id,
        paymentGateway: PaymentGatewayEnum.PAYU,
        ...verifyPaymentResponse,
        responseTime,
      });

      const transactionDetail = verifyPaymentResponse.response?.transactionDetails?.[paymentTransaction.orderId];
      const isSuccessful = verifyPaymentResponse.response?.status === 1 && transactionDetail?.mihpayid !== 'Not Found';

      if (isSuccessful) {
        MonitoringService.logMetric({
          code: this.getPayuApiCode(step),
          responseTime,
          status: 'success',
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            merchantId: this.config.key,
            merchantTransactionId: paymentTransaction.orderId,
          },
          response: verifyPaymentResponse.response,
        });
      } else {
        MonitoringService.logMetric({
          code: this.getPayuApiCode(step),
          responseTime,
          status: 'error',
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            merchantId: this.config.key,
            merchantTransactionId: paymentTransaction.orderId,
          },
          error: verifyPaymentResponse.response,
          response: verifyPaymentResponse.response,
        });
      }

      return {
        response: verifyPaymentResponse.response,
        isSuccessful,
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
        isRequestFailed: true,
      };
    }
  }

  public async initiateTransactionRefund(
    paymentTransaction: PaymentTransaction,
    refundAmount?: number,
  ): Promise<{ isRefundSuccess?: boolean; responseData?: Partial<InitiateRefundResponseDataType> }> {
    const payuTransactionId =
      paymentTransaction?.meta?.payuVerifyPaymentResponse?.transactionDetails?.[
        paymentTransaction.orderId
      ]?.mihpayid?.toString() || paymentTransaction.meta?.payuCallbackResponse?.mihpayid?.toString();

    const bankRefNum =
      paymentTransaction.meta?.payuVerifyPaymentResponse?.transactionDetails?.[paymentTransaction.orderId]
        ?.bankRefNum || paymentTransaction.meta?.payuCallbackResponse?.bank_ref_num?.toString();

    if (!payuTransactionId || !bankRefNum) {
      return {};
    }

    const netAmountDebited =
      paymentTransaction.meta?.payuVerifyPaymentResponse?.transactionDetails?.[paymentTransaction.orderId]
        ?.netAmountDebit;

    if (!refundAmount && !(paymentTransaction.amount === netAmountDebited)) {
      throw new Error(
        `Transaction amount ${paymentTransaction.amount} does not match net amount debited ${netAmountDebited}.`,
      );
    }

    const amountToRefund = refundAmount ?? paymentTransaction.amount;

    if (amountToRefund <= 0) {
      throw new Error(`Invalid refund amount: ${amountToRefund}. Amount must be greater than 0.`);
    }

    if (amountToRefund > paymentTransaction.amount) {
      throw new Error(
        `Refund amount ${amountToRefund} exceeds original transaction amount ${paymentTransaction.amount}. Cannot over-refund.`,
      );
    }
    const step = PayuStepEnum.INITIATE_REFUND;
    const customerId = paymentTransaction.customerId;
    const var2 = this.generateRefundToken();
    const hash = this.generateApiHash(PayuApiCommandEnum.CANCEL_REFUND_TRANSACTION, payuTransactionId);

    const request: InitiateRefundRequestDataType = {
      key: this.config.key,
      command: PayuApiCommandEnum.CANCEL_REFUND_TRANSACTION,
      var1: payuTransactionId,
      var2,
      var3: amountToRefund.toString(),
      hash,
      var5: this.getCallbackUrl(),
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
        paymentGateway: PaymentGatewayEnum.PAYU,
        ...initiateRefundResponse,
        responseTime,
      });

      const isRefundSuccess = this.getRefundStatus(initiateRefundResponse.response);

      if (isRefundSuccess) {
        MonitoringService.logMetric({
          code: this.getPayuApiCode(step),
          responseTime,
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            amountToRefund,
            merchantId: this.config.key,
          },
          response: initiateRefundResponse.response,
          status: 'success',
        });
      } else {
        MonitoringService.logMetric({
          code: this.getPayuApiCode(step),
          responseTime,
          status: 'error',
          payload: {
            customerId,
            transactionId: paymentTransaction.id,
            amountToRefund,
            merchantId: this.config.key,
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

  public async checkRefundStatus(
    paymentTransaction: PaymentTransaction,
    requestId: string,
  ): Promise<{ response?: Partial<CheckRefundStatusResponseDataType>; isSuccessful: boolean }> {
    const hash = this.generateApiHash(PayuApiCommandEnum.CHECK_ACTION_STATUS, requestId);
    const step = PayuStepEnum.CHECK_REFUND_STATUS;
    const customerId = paymentTransaction.customerId;
    const request: CheckRefundStatusRequestDataType = {
      key: this.config.key,
      command: PayuApiCommandEnum.CHECK_ACTION_STATUS,
      var1: requestId,
      hash,
    };

    try {
      const refundStatusService = new CheckRefundStatusApiService();
      const hrStart = process.hrtime.bigint();
      const refundStatusResponse = await refundStatusService.call(request);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await PaymentRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        transactionId: paymentTransaction.id,
        paymentGateway: PaymentGatewayEnum.PAYU,
        ...refundStatusResponse,
        responseTime,
      });

      const isSuccessful = refundStatusResponse.response?.status === 1;

      MonitoringService.logMetric({
        code: this.getPayuApiCode(step),
        responseTime,
        status: isSuccessful ? 'success' : 'error',
        payload: {
          customerId,
          transactionId: paymentTransaction.id,
          merchantId: this.config.key,
          requestId,
        },
        response: refundStatusResponse.response,
        ...(isSuccessful ? {} : { error: refundStatusResponse.response }),
      });

      return {
        response: refundStatusResponse.response,
        isSuccessful,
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

  public getRefundStatus(response: Partial<InitiateRefundResponseDataType> | null | undefined): boolean {
    if (!response) {
      return false;
    }

    if (response.status !== 1) {
      return false;
    }

    if (response.errorCode === '102' && response.status === 1) {
      return true;
    }

    const successMessages = ['Refund Request Queued', 'Cancel Request Queued'];
    return successMessages.some((message) => response.msg?.includes(message)) ?? false;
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
    step: PayuStepEnum;
    request: Record<string, unknown>;
  }): Promise<void> {
    const message = error?.response?.data
      ? error.response?.data
      : error.messages && _.isObject(error.messages)
      ? Object.entries(error.messages)
          .map((msg) => msg.join(' - '))
          .join(',')
      : error.messages || error.response?.data?.message || error.message || error;

    const code = this.getPayuApiCode(step);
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
      paymentGateway: PaymentGatewayEnum.PAYU,
      response: { error: message },
      errorDetails: message,
    });
  }
}

export default new PayuApiService();
