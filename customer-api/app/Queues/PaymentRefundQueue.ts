import PaymentRefundRequestLog, { PaymentRefundStatusEnum } from 'App/Models/PaymentRefundRequestLog';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import AirpayApiService from 'App/Libraries/Airpay';
import PayuApiService from 'App/Libraries/Payu';
import Utils from 'App/Utils/Utils';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';

type PayloadType = { paymentRefundRequestLogId: number };

type SendOptionsType = {
  customerId: number;
  bookingTransactionId: number;
  transactionId: number;
  refundReference: string;
  requestedAmount: number;
  paymentGateway?: PaymentGatewayEnum;
};

class PaymentRefundQueue extends BaseKafkaQueue<PayloadType> {
  private static readonly MAX_RETRY_COUNT = 5;

  private static readonly RETRY_DELAY_MS = 60000; // 1 minute delay between retries

  protected async storeError({ paymentRefundRequestLogId }: PayloadType, error: string): Promise<void> {
    const log = await PaymentRefundRequestLog.find(paymentRefundRequestLogId);
    if (!log) {
      return;
    }

    const retryCount = log.retryCount + 1;
    const shouldMarkAsFailed = retryCount >= PaymentRefundQueue.MAX_RETRY_COUNT;

    await PaymentRefundRequestLog.updateOneBy(
      { id: paymentRefundRequestLogId },
      {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
        retryCount,
        status: shouldMarkAsFailed ? PaymentRefundStatusEnum.FAILED : log.status,
        meta: {
          ...log.meta,
          retryHistory: [
            ...(log.meta?.retryHistory || []),
            {
              attemptedAt: DateTime.local().toISO() || '',
              error,
            },
          ],
        },
      },
    );

    MonitoringService.logMetric({
      code: MonitoringCode.PAYMENT_REFUND_QUEUE_ERROR,
      status: 'error',
      payload: {
        paymentRefundRequestLogId,
        customerId: log.customerId,
        bookingTransactionId: log.bookingTransactionId,
        transactionId: log.transactionId,
        retryCount,
        shouldMarkAsFailed,
      },
      error: { message: error },
    });
  }

  public async send(options: SendOptionsType): Promise<number> {
    const { customerId, bookingTransactionId, transactionId, refundReference, requestedAmount, paymentGateway } =
      options;

    const refundRequestLog = await PaymentRefundRequestLog.create({
      customerId,
      bookingTransactionId,
      transactionId,
      refundReference,
      requestedAmount,
      status: PaymentRefundStatusEnum.PENDING,
      paymentGateway: paymentGateway || PaymentGatewayEnum.AIRPAY,
      requestInitiatedAt: DateTime.local(),
      retryCount: 0,
      error: false,
    });

    try {
      await this.add({ paymentRefundRequestLogId: refundRequestLog.id });
      return refundRequestLog.id;
    } catch (error) {
      await this.storeError(
        { paymentRefundRequestLogId: refundRequestLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
      throw error;
    }
  }

  public async retry({ paymentRefundRequestLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ paymentRefundRequestLogId });
    } catch (error) {
      await this.storeError(
        { paymentRefundRequestLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ paymentRefundRequestLogId }: PayloadType): Promise<boolean> {
    const startTime = process.hrtime.bigint();
    const log = await PaymentRefundRequestLog.find(paymentRefundRequestLogId);

    if (!log) {
      return false;
    }

    if (log.status === PaymentRefundStatusEnum.SUCCESS) {
      return true;
    }

    try {
      // log.bookingTransactionId is reward-service's own numeric id —
      // BookingTransaction now lives there, so the local join through it was
      // silently finding nothing for any post-migration refund. Not needed
      // anyway: log.transactionId/log.customerId already identify everything
      // this method actually uses (customer-api's own PaymentTransaction,
      // Payment domain, never migrated).
      const paymentTransaction = await PaymentTransaction.find(log.transactionId);

      if (!paymentTransaction) {
        throw new Error('Payment transaction not found');
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let refundResponse: { isRefundSuccess?: boolean; responseData?: any };

      if (log.paymentGateway === PaymentGatewayEnum.PAYU) {
        const payuResponse = await PayuApiService.initiateTransactionRefund(
          paymentTransaction,
          log.requestedAmount,
        );
        refundResponse = {
          isRefundSuccess: payuResponse.isRefundSuccess,
          responseData: payuResponse.responseData,
        };
      } else {
        const airpayResponse = await AirpayApiService.initiateTransactionRefund(
          log.customerId,
          paymentTransaction,
          log.requestedAmount,
        );
        refundResponse = {
          isRefundSuccess: airpayResponse.isRefundSuccess,
          responseData: airpayResponse.responseData,
        };
      }

      const endTime = process.hrtime.bigint();
      const responseTime = Utils.ms(startTime, endTime);

      // Extract gateway-specific refund ID from API response for audit purposes
      let paymentGatewayRefundId: string | undefined;
      try {
        if (log.paymentGateway === PaymentGatewayEnum.PAYU) {
          // PayU returns request_id as the refund tracking identifier
          paymentGatewayRefundId =
            refundResponse.responseData?.requestId || refundResponse.responseData?.request_id || undefined;
        } else {
          // Airpay returns refundairpayid in the transactions array
          if (refundResponse.responseData?.transactions?.[0]?.refundairpayid) {
            paymentGatewayRefundId = refundResponse.responseData.transactions[0].refundairpayid;
          }
        }
      } catch (error) {
        // If extraction fails, it's not critical since we use FIFO matching
      }

      await PaymentRefundRequestLog.updateOneBy(
        { id: log.id },
        {
          status: refundResponse.isRefundSuccess
            ? PaymentRefundStatusEnum.REFUND_REQUESTED
            : PaymentRefundStatusEnum.FAILED,
          apiCalledAt: DateTime.local(),
          paymentGatewayRefundId,
          error: !refundResponse.isRefundSuccess,
          errorAt: refundResponse.isRefundSuccess ? undefined : DateTime.local(),
          errorDetails: refundResponse.isRefundSuccess ? undefined : 'Payment gateway returned refund failure',
          meta: {
            ...log.meta,
            paymentGatewayApiResponse: {
              isRefundSuccess: refundResponse.isRefundSuccess,
              paymentGatewayRefundId,
              responseTime,
              fullResponse: refundResponse.responseData,
            },
          },
        },
      );

      MonitoringService.logMetric({
        code: MonitoringCode.PAYMENT_REFUND_QUEUE_PROCESS,
        responseTime,
        status: refundResponse.isRefundSuccess ? 'success' : 'error',
        payload: {
          paymentRefundRequestLogId: log.id,
          customerId: log.customerId,
          bookingTransactionId: log.bookingTransactionId,
          transactionId: log.transactionId,
          requestedAmount: log.requestedAmount,
          refundReference: log.refundReference,
        },
        response: { isRefundSuccess: refundResponse.isRefundSuccess },
      });

      return true;
    } catch (error) {
      const endTime = process.hrtime.bigint();
      const responseTime = Utils.ms(startTime, endTime);

      MonitoringService.logMetric({
        code: MonitoringCode.PAYMENT_REFUND_QUEUE_PROCESS,
        responseTime,
        status: 'error',
        payload: {
          paymentRefundRequestLogId: log.id,
          customerId: log.customerId,
          bookingTransactionId: log.bookingTransactionId,
          transactionId: log.transactionId,
          refundReference: log.refundReference,
        },
        error: { message: Utils.collectionToString((error as Error).message || String(error)) },
      });

      await this.storeError(
        { paymentRefundRequestLogId: log.id },
        Utils.collectionToString(error.messages || error.message || error),
      );

      const updatedLog = await PaymentRefundRequestLog.find(log.id);
      if (updatedLog && updatedLog.retryCount < PaymentRefundQueue.MAX_RETRY_COUNT) {
        await Utils.delay(PaymentRefundQueue.RETRY_DELAY_MS);
        await this.retry({ paymentRefundRequestLogId: log.id });
      }

      return false;
    }
  }
}

export default new PaymentRefundQueue();
