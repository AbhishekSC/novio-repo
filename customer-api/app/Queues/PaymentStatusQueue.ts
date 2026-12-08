import PaymentStatusQueueLog from 'App/Models/PaymentStatusQueueLog';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import PaymentGateway from '../Services/PaymentGateway';

type PayloadType = { paymentStatusQueueLogId: number };

type PaymentStatusEventOptionsType = {
  transactionId: number;
  status: PaymentTransactionStatusEnum;
  paymentGateway: PaymentGatewayEnum;
};

class PaymentStatusQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ paymentStatusQueueLogId }: PayloadType, error: string): Promise<void> {
    await PaymentStatusQueueLog.updateOneBy(
      { id: paymentStatusQueueLogId },
      {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      },
    );
  }

  public async send(options: PaymentStatusEventOptionsType): Promise<void> {
    const paymentStatusQueueLog = await PaymentStatusQueueLog.create({
      transactionId: options.transactionId,
      status: options.status,
      paymentGateway: options.paymentGateway,
      retryCount: 0,
    });

    try {
      await this.add({ paymentStatusQueueLogId: paymentStatusQueueLog.id });
    } catch (error) {
      await this.storeError({ paymentStatusQueueLogId: paymentStatusQueueLog.id }, Utils.collectionToString(error));
    }
  }

  public async retry({ paymentStatusQueueLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ paymentStatusQueueLogId });
    } catch (error) {
      await this.storeError({ paymentStatusQueueLogId }, Utils.collectionToString(error));
    }
  }

  public async process({ paymentStatusQueueLogId }: PayloadType): Promise<boolean> {
    await Utils.addRandomDelay();
    const startTime = process.hrtime.bigint();
    const paymentStatusQueueLog = await PaymentStatusQueueLog.find(paymentStatusQueueLogId);

    if (!paymentStatusQueueLog) {
      return false;
    }

    try {
      const paymentTransaction = await PaymentTransaction.find(paymentStatusQueueLog.transactionId);

      if (!paymentTransaction) {
        throw 'Transaction not found';
      }

      if (
        ![
          PaymentTransactionStatusEnum.PENDING,
          PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
          PaymentTransactionStatusEnum.REFUND_INITIATED,
        ].includes(paymentTransaction.transactionStatus)
      ) {
        throw 'Transaction already processed';
      }

      await PaymentGateway.checkPaymentStatus(paymentTransaction);

      Object.assign(paymentStatusQueueLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });

      await paymentStatusQueueLog.save();

      MonitoringService.logMetric({
        code: MonitoringCode.PAYMENT_STATUS_QUEUE_PROCESS,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: {
          paymentStatusQueueLogId,
          transactionId: paymentTransaction.id,
          customerId: paymentTransaction.customerId,
          previousStatus: paymentStatusQueueLog.status,
          paymentGateway: paymentTransaction.paymentGateway,
          productType: paymentTransaction.productType,
        },
        response: { transactionStatus: paymentTransaction.transactionStatus },
      });

      return true;
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.PAYMENT_STATUS_QUEUE_PROCESS,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: {
          paymentStatusQueueLogId,
          transactionId: paymentStatusQueueLog?.transactionId,
        },
        error: { message: Utils.collectionToString(error) },
      });
      await this.storeError({ paymentStatusQueueLogId: paymentStatusQueueLog.id }, Utils.collectionToString(error));
      return false;
    }
  }
}

export default new PaymentStatusQueue();
