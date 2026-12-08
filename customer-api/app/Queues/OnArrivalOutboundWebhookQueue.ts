import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import OnArrivalOutboundWebhookLog, {
  OnArrivalOutboundWebhookTypeEnum,
  OnArrivalOutboundWebhookStatusEnum,
} from 'App/Models/OnArrivalOutboundWebhookLog';
import OnArrivalApiService from 'App/Libraries/OnArrival';
import { PaymentWebhookRequestDataType } from 'App/Libraries/OnArrival/PaymentWebhook';
import { RefundWebhookRequestDataType } from 'App/Libraries/OnArrival/RefundWebhook';
import Utils from 'App/Utils/Utils';

type PayloadType = { onArrivalOutboundWebhookLogId: number };

const MAX_RETRY_COUNT = 5;
const RETRY_DELAY_MS = 60000; // 1 minute delay between retries

class OnArrivalOutboundWebhookQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ onArrivalOutboundWebhookLogId }: PayloadType, error: string): Promise<void> {
    const log = await OnArrivalOutboundWebhookLog.find(onArrivalOutboundWebhookLogId);
    if (!log) {
      return;
    }

    const newRetryCount = (log.retryCount || 0) + 1;

    await OnArrivalOutboundWebhookLog.updateOneBy(
      { id: onArrivalOutboundWebhookLogId },
      {
        status:
          newRetryCount >= MAX_RETRY_COUNT
            ? OnArrivalOutboundWebhookStatusEnum.PERMANENTLY_FAILED
            : OnArrivalOutboundWebhookStatusEnum.FAILED,
        errorDetails: error,
        lastAttemptAt: DateTime.now(),
        retryCount: newRetryCount,
      },
    );
  }

  public async sendPaymentWebhook(webhookData: PaymentWebhookRequestDataType, customerId: number): Promise<void> {
    const log = await OnArrivalOutboundWebhookLog.validateCreate({
      customerId,
      webhookType: OnArrivalOutboundWebhookTypeEnum.PAYMENT,
      status: OnArrivalOutboundWebhookStatusEnum.PENDING,
      bookingTransactionId: parseInt(webhookData.paymentId),
      request: webhookData,
      retryCount: 0,
    });

    try {
      await this.add({ onArrivalOutboundWebhookLogId: log.id });
    } catch (error) {
      await this.storeError({ onArrivalOutboundWebhookLogId: log.id }, Utils.collectionToString(error));
    }
  }

  public async sendRefundWebhook(
    webhookData: RefundWebhookRequestDataType & { refundSubTransactionId?: number },
    customerId: number,
  ): Promise<void> {
    const log = await OnArrivalOutboundWebhookLog.validateCreate({
      customerId,
      webhookType: OnArrivalOutboundWebhookTypeEnum.REFUND,
      status: OnArrivalOutboundWebhookStatusEnum.PENDING,
      bookingTransactionId: parseInt(webhookData.paymentId),
      refundSubTransactionId: webhookData.refundSubTransactionId,
      request: webhookData,
      retryCount: 0,
    });

    try {
      await this.add({ onArrivalOutboundWebhookLogId: log.id });
    } catch (error) {
      await this.storeError({ onArrivalOutboundWebhookLogId: log.id }, Utils.collectionToString(error));
    }
  }

  public async retry({ onArrivalOutboundWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ onArrivalOutboundWebhookLogId });
    } catch (error) {
      await this.storeError({ onArrivalOutboundWebhookLogId }, Utils.collectionToString(error));
    }
  }

  protected async process({ onArrivalOutboundWebhookLogId }: PayloadType): Promise<boolean> {
    const log = await OnArrivalOutboundWebhookLog.find(onArrivalOutboundWebhookLogId);

    if (!log) {
      return false;
    }

    const startTime = process.hrtime.bigint();

    try {
      await OnArrivalOutboundWebhookLog.updateOneBy(
        { id: log.id },
        {
          status: OnArrivalOutboundWebhookStatusEnum.IN_PROGRESS,
          lastAttemptAt: DateTime.now(),
        },
      );

      let response: unknown;

      if (log.webhookType === OnArrivalOutboundWebhookTypeEnum.PAYMENT) {
        response = await OnArrivalApiService.sendPaymentWebhook(log.request as PaymentWebhookRequestDataType);
      } else if (log.webhookType === OnArrivalOutboundWebhookTypeEnum.REFUND) {
        response = await OnArrivalApiService.sendRefundWebhook({
          ...(log.request as RefundWebhookRequestDataType),
          refundSubTransactionId: log.refundSubTransactionId,
        });
      } else {
        throw new Error(`Unknown webhook type: ${log.webhookType}`);
      }

      await OnArrivalOutboundWebhookLog.updateOneBy(
        { id: log.id },
        {
          status: OnArrivalOutboundWebhookStatusEnum.COMPLETED,
          response: response as Record<string, unknown>,
          statusCode: 200,
          responseTime: Utils.ms(startTime, process.hrtime.bigint()),
          lastAttemptAt: DateTime.now(),
          completedAt: DateTime.now(),
        },
      );

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_OUTBOUND_WEBHOOK_SENT,
        status: 'success',
        responseTime: Utils.ms(startTime, process.hrtime.bigint()),
        payload: { onArrivalOutboundWebhookLogId: log.id, webhookType: log.webhookType },
        response: {
          customerId: log.customerId,
          bookingTransactionId: log.bookingTransactionId,
          webhookType: log.webhookType,
          retryCount: log.retryCount,
        },
      });

      return true;
    } catch (error) {
      const errorMessage = Utils.collectionToString(error.messages || error.message || error);
      const newRetryCount = (log.retryCount || 0) + 1;

      if (newRetryCount >= MAX_RETRY_COUNT) {
        await OnArrivalOutboundWebhookLog.updateOneBy(
          { id: log.id },
          {
            status: OnArrivalOutboundWebhookStatusEnum.PERMANENTLY_FAILED,
            errorDetails: errorMessage,
            lastAttemptAt: DateTime.now(),
            retryCount: newRetryCount,
          },
        );

        MonitoringService.logMetric({
          code: MonitoringCode.ON_ARRIVAL_OUTBOUND_WEBHOOK_PERMANENTLY_FAILED,
          status: 'error',
          payload: { onArrivalOutboundWebhookLogId: log.id, webhookType: log.webhookType },
          error: {
            message: errorMessage,
            retryCount: newRetryCount,
            customerId: log.customerId,
            bookingTransactionId: log.bookingTransactionId,
          },
        });
      } else {
        await OnArrivalOutboundWebhookLog.updateOneBy(
          { id: log.id },
          {
            status: OnArrivalOutboundWebhookStatusEnum.FAILED,
            errorDetails: errorMessage,
            lastAttemptAt: DateTime.now(),
            retryCount: newRetryCount,
          },
        );

        await Utils.delay(RETRY_DELAY_MS);
        await this.retry({ onArrivalOutboundWebhookLogId: log.id });
      }

      return false;
    }
  }
}

export default new OnArrivalOutboundWebhookQueue();
