import axios from 'axios';
import { DateTime } from 'luxon';
import env from '#start/env';
import { type PaymentGatewayEnum } from '#contracts/enums/on_arrival';
import { WEBHOOK_MAX_RETRIES, WEBHOOK_RETRY_DELAY_MS } from '#contracts/constants/on_arrival';
import OnArrivalOutboundWebhookLog, {
  OnArrivalOutboundWebhookTypeEnum,
  OnArrivalOutboundWebhookStatusEnum,
} from '#models/on_arrival_outbound_webhook_log';
import OnArrivalOutboundWebhookProducer from '#producers/onarrival_outbound_webhook_producer';
import MonitoringService from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import logger from '@adonisjs/core/services/logger';

export type PaymentWebhookRequestDataType = {
  paymentId: string;
  orderId: string;
  amountInCash: number;
  amountInCoins: number;
  totalAmount: number;
  coinRedeemed: number;
  status: string;
  paymentGateway: PaymentGatewayEnum;
  paymentMode?: string;
  userId: string;
  currency: string;
  payedAt?: string;
  createdAt: string;
  gatewayResponseCode?: string;
  utr: string;
  rrn?: string;
  earnedCampaigns?: Array<Record<string, unknown>>;
  failureReason?: string;
  metadata?: Record<string, unknown>;
};

export type RefundWebhookRequestDataType = {
  refundId: string;
  paymentId: string;
  status: string;
  refundAmount: number;
  cashRefunded: number;
  coinsRefunded: number;
  coinsRefundedValue: number;
  refundGateway: PaymentGatewayEnum;
  isPartialRefund: boolean;
  createdAt: string;
  refundedAt?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
};

// Ported from customer-api's app/Libraries/OnArrival (Base.ts/PaymentWebhook/RefundWebhook)
// + app/Queues/OnArrivalOutboundWebhookQueue.ts — OnArrival's outbound partner
// notification now lives here since the booking state it reports on does too.
//
// Durable retry restored to match the original: sendPaymentWebhook/
// sendRefundWebhook just persist a log row and enqueue it
// (reward-onarrival-outbound-webhook-topic, consumed by
// onarrival_outbound_webhook_handler.ts); attemptWithRetry() does the actual
// HTTP call + 60s-delay/WEBHOOK_MAX_RETRIES=5 retry loop, run by the
// consumer, matching customer-api's original MAX_RETRY_COUNT=5.
class OnArrivalOutboundWebhookService {
  private get baseUrl(): string {
    return env.get('ON_ARRIVAL_API_BASE_URL').replace(/\/$/, '');
  }

  private get headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': env.get('ON_ARRIVAL_API_KEY').release(),
    };
  }

  public async sendPaymentWebhook(data: PaymentWebhookRequestDataType, customerId: number): Promise<void> {
    const log = await OnArrivalOutboundWebhookLog.create({
      customerId,
      webhookType: OnArrivalOutboundWebhookTypeEnum.PAYMENT,
      status: OnArrivalOutboundWebhookStatusEnum.PENDING,
      bookingTransactionId: Number.parseInt(data.paymentId, 10),
      request: data,
      retryCount: 0,
    });
    await this.enqueue(log.id);
  }

  public async sendRefundWebhook(
    data: RefundWebhookRequestDataType & { refundSubTransactionId?: number },
    customerId: number,
  ): Promise<void> {
    const log = await OnArrivalOutboundWebhookLog.create({
      customerId,
      webhookType: OnArrivalOutboundWebhookTypeEnum.REFUND,
      status: OnArrivalOutboundWebhookStatusEnum.PENDING,
      bookingTransactionId: Number.parseInt(data.paymentId, 10),
      refundSubTransactionId: data.refundSubTransactionId ?? null,
      request: data,
      retryCount: 0,
    });
    await this.enqueue(log.id);
  }

  private async enqueue(onArrivalOutboundWebhookLogId: number): Promise<void> {
    try {
      await OnArrivalOutboundWebhookProducer.send({ onArrivalOutboundWebhookLogId });
    } catch (error) {
      logger.error(
        { err: error, onArrivalOutboundWebhookLogId },
        `[OnArrivalOutboundWebhookService] Failed to enqueue log ${onArrivalOutboundWebhookLogId}`,
      );
      throw error;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async post(path: string, data: Record<string, unknown>): Promise<{ status: number; data: unknown }> {
    const response = await axios.post(`${this.baseUrl}${path}`, data, {
      headers: this.headers,
      timeout: 30000,
    });
    return { status: response.status, data: response.data };
  }

  // Entry point for onarrival_outbound_webhook_handler.ts.
  public async attemptWithRetry(logId: number): Promise<void> {
    const log = await OnArrivalOutboundWebhookLog.find(logId);
    if (!log || log.status === OnArrivalOutboundWebhookStatusEnum.COMPLETED) {
      return;
    }

    const startedAt = Date.now();
    try {
      await log
        .merge({
          status: OnArrivalOutboundWebhookStatusEnum.IN_PROGRESS,
          lastAttemptAt: DateTime.now(),
        })
        .save();

      const path =
        log.webhookType === OnArrivalOutboundWebhookTypeEnum.PAYMENT
          ? '/api/v1/payment/webhook?type=PAYMENT&gateway=NOVIO_GATEWAY'
          : '/api/v1/payment/webhook?type=REFUND&gateway=NOVIO_GATEWAY';

      const response = await this.post(path, log.request);

      await log
        .merge({
          status: OnArrivalOutboundWebhookStatusEnum.COMPLETED,
          response: response.data as Record<string, unknown>,
          statusCode: response.status,
          responseTime: Date.now() - startedAt,
          lastAttemptAt: DateTime.now(),
          completedAt: DateTime.now(),
        })
        .save();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_OUTBOUND_WEBHOOK_SENT,
        status: 'success',
        responseTime: Date.now() - startedAt,
        payload: { onArrivalOutboundWebhookLogId: log.id, webhookType: log.webhookType },
        response: {
          customerId: log.customerId,
          bookingTransactionId: log.bookingTransactionId,
          webhookType: log.webhookType,
          retryCount: log.retryCount,
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const retryCount = (log.retryCount || 0) + 1;

      if (retryCount >= WEBHOOK_MAX_RETRIES) {
        await log
          .merge({
            status: OnArrivalOutboundWebhookStatusEnum.PERMANENTLY_FAILED,
            retryCount,
            errorDetails: errorMessage,
            lastAttemptAt: DateTime.now(),
          })
          .save();

        MonitoringService.logMetric({
          code: MonitoringCode.ON_ARRIVAL_OUTBOUND_WEBHOOK_PERMANENTLY_FAILED,
          status: 'error',
          error: { message: errorMessage },
          payload: {
            onArrivalOutboundWebhookLogId: log.id,
            webhookType: log.webhookType,
            retryCount,
          },
          response: { customerId: log.customerId, bookingTransactionId: log.bookingTransactionId },
        });
        return;
      }

      await log
        .merge({
          status: OnArrivalOutboundWebhookStatusEnum.FAILED,
          retryCount,
          errorDetails: errorMessage,
          lastAttemptAt: DateTime.now(),
        })
        .save();

      await this.delay(WEBHOOK_RETRY_DELAY_MS);
      await this.attemptWithRetry(logId);
    }
  }
}

export default new OnArrivalOutboundWebhookService();
