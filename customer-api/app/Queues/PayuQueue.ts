import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import PayuService from 'App/Services/PaymentGateway/PayuService';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import {
  PayUWebhookPayloadType,
  PayURefundWebhookPayloadType,
  PayUDisputeWebhookPayloadType,
} from '../../contracts/types/PayU';
import { PayUTransactionStatusEnum, PayUUnmappedStatusEnum } from 'Contracts/enums/PayU';
import PayuApiService from 'App/Libraries/Payu';

type PayuWebhookPayload = PayUWebhookPayloadType | PayURefundWebhookPayloadType | PayUDisputeWebhookPayloadType;

type PayloadType = { paymentWebhookLogId: number };

enum PayuWebhookType {
  TRANSACTION = 'transaction',
  REFUND = 'refund',
  CHARGEBACK = 'chargeback',
}

class PayuQueue extends BaseKafkaQueue<PayloadType> {
  private getErrorMessage(error: unknown): string {
    const typedError = error as Error & {
      messages?: string | Record<string, unknown> | Record<string, unknown>[] | null;
    };

    return Utils.collectionToString(typedError.messages || typedError.message || String(error));
  }

  protected async storeError({ paymentWebhookLogId }: PayloadType, error: string): Promise<void> {
    await PaymentWebhookLog.updateOneBy(
      { id: paymentWebhookLogId },
      { error: true, errorAt: DateTime.local(), errorDetails: error },
    );
  }

  public async send(webhookPayload: Record<string, unknown>): Promise<void> {
    const webhookLog = await PaymentWebhookLog.create({
      response: webhookPayload,
      retryCount: 0,
      paymentGateway: PaymentGatewayEnum.PAYU,
    });

    try {
      await this.add({ paymentWebhookLogId: webhookLog.id });
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);
      await this.storeError({ paymentWebhookLogId: webhookLog.id }, errorMessage);
    }
  }

  public async retry({ paymentWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ paymentWebhookLogId });
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);
      await this.storeError({ paymentWebhookLogId }, errorMessage);
    }
  }

  private getWebhookType(payload: PayuWebhookPayload): PayuWebhookType {
    const action = (payload.action as string)?.toLowerCase();

    const event = (payload.event as string)?.toLowerCase();

    if (action === 'refund' || payload.request_id) {
      return PayuWebhookType.REFUND;
    }

    if (event === 'dispute' || payload.cb_id || action === 'dispute') {
      return PayuWebhookType.CHARGEBACK;
    }

    return PayuWebhookType.TRANSACTION;
  }

  public async process({ paymentWebhookLogId }: PayloadType): Promise<boolean> {
    await Utils.addRandomDelay();
    const startTime = process.hrtime.bigint();
    const paymentWebhookLog = await PaymentWebhookLog.find(paymentWebhookLogId);

    if (!paymentWebhookLog) {
      return false;
    }

    if (paymentWebhookLog.processed) {
      MonitoringService.logMetric({
        code: MonitoringCode.PAYU_WEBHOOK_CALLBACK_PROCESS,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { paymentWebhookLogId },
        response: { note: 'Webhook already processed, skipping' },
      });
      return true;
    }

    try {
      if (!paymentWebhookLog.response) {
        throw 'Response not received in webhook callback';
      }

      const payload = paymentWebhookLog.response as PayuWebhookPayload;
      const webhookType = this.getWebhookType(payload);

      switch (webhookType) {
        case PayuWebhookType.REFUND:
          await this.processRefundWebhook(paymentWebhookLog, payload as PayURefundWebhookPayloadType);
          break;
        case PayuWebhookType.CHARGEBACK:
          await this.processChargebackWebhook(paymentWebhookLog, payload as PayUDisputeWebhookPayloadType);
          break;
        case PayuWebhookType.TRANSACTION:
        default:
          await this.processTransactionWebhook(paymentWebhookLog, payload as PayUWebhookPayloadType);
          break;
      }

      MonitoringService.logMetric({
        code: MonitoringCode.PAYU_WEBHOOK_CALLBACK_PROCESS,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: {
          paymentWebhookLogId,
          webhookType,
        },
      });

      return true;
    } catch (error) {
      const errorMessage = this.getErrorMessage(error);

      MonitoringService.logMetric({
        code: MonitoringCode.PAYU_WEBHOOK_CALLBACK_PROCESS,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { paymentWebhookLogId },
        error: { message: errorMessage },
      });

      await this.storeError({ paymentWebhookLogId: paymentWebhookLog.id }, errorMessage);
    }

    return true;
  }

  private async processTransactionWebhook(
    paymentWebhookLog: PaymentWebhookLog,
    payload: PayUWebhookPayloadType,
  ): Promise<void> {
    if (!PayuService.verifyWebhookHash(payload)) {
      await PaymentWebhookLog.updateOneBy(
        { id: paymentWebhookLog.id },
        {
          processed: true,
          processedAt: DateTime.local(),
          error: true,
          errorDetails: 'Invalid webhook hash verification failed',
        },
      );
      return;
    }

    const orderId = payload.txnid;
    if (!orderId) {
      throw 'txnid missing from PayU webhook payload';
    }

    Object.assign(paymentWebhookLog, { orderId });
    await paymentWebhookLog.save();

    const paymentTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('orderId'), orderId)
      .andWhere(PaymentTransaction.queryColumn('paymentGateway'), PaymentGatewayEnum.PAYU)
      .first();

    if (!paymentTransaction) {
      throw 'transaction not found';
    }

    const transactionStatus = PayuService.getTransactionStatus(
      payload.status as PayUTransactionStatusEnum,
      payload.unmappedstatus as PayUUnmappedStatusEnum,
    );

    // If transaction is already cancelled, don't process
    if (paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.CANCELLED) {
      Object.assign(paymentWebhookLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
        errorDetails: 'Transaction cancelled, Webhook not processed',
      });
      await paymentWebhookLog.save();

      MonitoringService.logMetric({
        code: MonitoringCode.PAYU_WEBHOOK_CALLBACK_PROCESS,
        status: 'success',
        payload: {
          paymentWebhookLogId: paymentWebhookLog.id,
          orderId,
          customerId: paymentTransaction.customerId,
          transactionId: paymentTransaction.id,
          productType: paymentTransaction.productType,
        },
        response: { transactionStatus, note: 'Transaction cancelled, Webhook not processed' },
      });
      return;
    }

    if (
      [
        AirpayTransactionProductTypeEnum.REWARD,
        AirpayTransactionProductTypeEnum.NOVIO_SCORE,
        AirpayTransactionProductTypeEnum.FLIGHT_BOOKING,
      ].includes(paymentTransaction.productType)
    ) {
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        payuCallbackResponse: payload,
      });

      await PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          meta: paymentTransactionMeta,
        },
      );

      await paymentTransaction.refresh();

      if (!PayuService.canUpdateStatus(paymentTransaction.transactionStatus)) {
        return;
      }

      const {
        response: verifyPaymentResponse,
        isSuccessful,
        isRequestFailed,
      } = await PayuApiService.verifyPayment(paymentTransaction);

      if (isRequestFailed) {
        throw 'PayU Verify Payment API call failed';
      }

      if (isSuccessful && verifyPaymentResponse) {
        if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
          await PayuService.handlePayuBookingStatusUpdate({
            transactionId: paymentTransaction.id,
            response: verifyPaymentResponse,
            isCallback: false,
          });
        } else {
          await PayuService.handlePayuStatusUpdate({
            transactionId: paymentTransaction.id,
            response: verifyPaymentResponse,
            isCallback: false,
          });
        }
      } else {
        await paymentTransaction.refresh();
        await PayuService.markPaymentTransactionCancelled(paymentTransaction);
      }

      await paymentTransaction.refresh();

      Object.assign(paymentWebhookLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await paymentWebhookLog.save();

      MonitoringService.logMetric({
        code: MonitoringCode.PAYU_WEBHOOK_CALLBACK_PROCESS,
        status: 'success',
        payload: {
          paymentWebhookLogId: paymentWebhookLog.id,
          orderId,
          customerId: paymentTransaction.customerId,
          transactionId: paymentTransaction.id,
          productType: paymentTransaction.productType,
        },
        response: {
          payuStatus:
            paymentTransaction.meta?.payuVerifyPaymentResponse?.transactionDetails?.[orderId]?.status ||
            payload?.status,
          payuUnmappedStatus:
            paymentTransaction.meta?.payuVerifyPaymentResponse?.transactionDetails?.[orderId]?.unmappedstatus ||
            payload?.unmappedstatus,
        },
      });
      return;
    }
  }

  private async processRefundWebhook(
    paymentWebhookLog: PaymentWebhookLog,
    payload: PayURefundWebhookPayloadType,
  ): Promise<void> {
    const orderId = payload.merchantTxnId as string;
    if (!orderId) {
      throw 'merchantTxnId missing from PayU refund webhook payload';
    }

    Object.assign(paymentWebhookLog, { orderId });
    await paymentWebhookLog.save();

    const paymentTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('orderId'), orderId)
      .andWhere(PaymentTransaction.queryColumn('paymentGateway'), PaymentGatewayEnum.PAYU)
      .first();

    if (!paymentTransaction) {
      throw `Payment transaction not found for refund webhook for txnId: ${payload.txnId})`;
    }

    const refundVerification = await PayuService.verifyRefundWebhook(paymentTransaction, payload);
    if (!refundVerification.isValid) {
      await PaymentWebhookLog.updateOneBy(
        { id: paymentWebhookLog.id },
        {
          processed: true,
          processedAt: DateTime.local(),
          error: true,
          errorDetails: refundVerification.reason || 'Refund webhook verification failed',
        },
      );

      MonitoringService.logMetric({
        code: MonitoringCode.PAYU_REFUND_WEBHOOK_PROCESS,
        status: 'error',
        payload: {
          paymentWebhookLogId: paymentWebhookLog.id,
          orderId: payload.merchantTxnId,
          mihpayid: payload.mihpayid,
          customerId: paymentTransaction.customerId,
          transactionId: paymentTransaction.id,
          productType: paymentTransaction.productType,
        },
        error: { message: refundVerification.reason },
        response: { token: payload.token, request_id: payload.request_id },
      });
      return;
    }

    await PayuService.handleRefundWebhook(paymentTransaction, refundVerification.payuRefundStatusResponse, payload);

    await this.markProcessed(paymentWebhookLog.id);

    MonitoringService.logMetric({
      code: MonitoringCode.PAYU_REFUND_WEBHOOK_PROCESS,
      status: 'success',
      payload: {
        paymentWebhookLogId: paymentWebhookLog.id,
        orderId: payload.merchantTxnId,
        mihpayid: payload.mihpayid,
        customerId: paymentTransaction.customerId,
        transactionId: paymentTransaction.id,
        productType: paymentTransaction.productType,
      },
      response: {
        refundStatus: payload.status,
        payuRefundStatusResponse: refundVerification.payuRefundStatusResponse,
      },
    });
  }

  private async processChargebackWebhook(
    paymentWebhookLog: PaymentWebhookLog,
    payload: PayUDisputeWebhookPayloadType,
  ): Promise<void> {
    const payuTransactionId = payload.txn_id;

    if (!payuTransactionId) {
      throw 'txn_id missing from PayU dispute webhook payload';
    }

    await PaymentWebhookLog.updateOneBy({ id: paymentWebhookLog.id }, { orderId: payuTransactionId });

    const paymentTransaction = await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('orderId'), payuTransactionId)
      .andWhere(PaymentTransaction.queryColumn('paymentGateway'), PaymentGatewayEnum.PAYU)
      .first();

    if (!paymentTransaction) {
      throw `Payment transaction not found for dispute webhook (orderId/txn_id: ${payuTransactionId})`;
    }

    await PayuService.handleChargebackWebhook(paymentTransaction, payload);

    await this.emitChargeBackAnalyticsEvent({
      txn: paymentTransaction,
      cbAmount: Number(payload.cb_amount) || paymentTransaction.amount,
      cbStatus: payload.cb_status,
      cbType: payload.cb_type,
    });

    await this.markProcessed(paymentWebhookLog.id);

    MonitoringService.logMetric({
      code: MonitoringCode.PAYU_CHARGEBACK_WEBHOOK_PROCESS,
      status: 'success',
      payload: {
        paymentWebhookLogId: paymentWebhookLog.id,
        txnId: payuTransactionId,
        customerId: paymentTransaction.customerId,
        transactionId: paymentTransaction.id,
        productType: paymentTransaction.productType,
      },
      response: { cbStatus: payload.cb_status, cbType: payload.cb_type, cbAmount: payload.cb_amount },
    });
  }

  private async markProcessed(paymentWebhookLogId: number, errorDetails?: string): Promise<void> {
    await PaymentWebhookLog.updateOneBy(
      { id: paymentWebhookLogId },
      {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
        ...(errorDetails ? { errorDetails } : {}),
      },
    );
  }

  public async emitChargeBackAnalyticsEvent({
    txn,
    cbAmount,
    cbStatus,
    cbType,
  }: {
    txn: PaymentTransaction;
    cbAmount: number;
    cbStatus?: string;
    cbType?: string;
  }): Promise<void> {
    try {
      await CleverTapQueue.send({
        step: CleverTapEventEnum.PAYU_CHARGEBACK,
        customerId: txn.customerId,
        orderId: txn.orderId,
        productType: txn.productType,
        amountPaid: cbAmount,
        transactionStatus: txn.transactionStatus,
        transactionPaymentStatus: cbStatus,
        response: { cbType },
      });
    } catch (error) {
      console.error(`Failed to send CleverTap PayU chargeback event for transaction ${txn.id}:`, error);
    }

    try {
      await this.sendChargeBackAlertEmail({ txn, cbAmount, cbStatus, cbType });
    } catch (error) {
      console.error(`Failed to send chargeback alert email for transaction ${txn.id}:`, error);
    }

    try {
      await MixPanelQueue.send({
        step: MixPanelEventsEnum.PAYU_CHARGEBACK,
        customerId: txn.customerId,
        orderId: txn.orderId,
        productType: txn.productType,
        amountPaid: cbAmount,
        transactionStatus: txn.transactionStatus,
        transactionPaymentStatus: cbStatus,
      });
    } catch (error) {
      console.error(`Failed to send MixPanel PayU chargeback event for transaction ${txn.id}:`, error);
    }
  }

  public async sendChargeBackAlertEmail({
    txn,
    cbAmount,
    cbStatus,
    cbType,
  }: {
    txn: PaymentTransaction;
    cbAmount: number;
    cbStatus?: string;
    cbType?: string;
  }): Promise<void> {
    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.PAYU_CHARGEBACK_ALERT,
      email: ['aman.mittal@credilio.in'],
      params: {
        subject: `PayU Charge-Back Alert - Order ${txn.orderId}`,
        orderId: txn.orderId,
        customerId: txn.customerId,
        productType: txn.productType,
        amountPaid: cbAmount,
        transactionStatus: txn.transactionStatus,
        cbStatus,
        cbType,
      },
    };
    await EmailQueue.send(emailOptions);
  }
}

export default new PayuQueue();
