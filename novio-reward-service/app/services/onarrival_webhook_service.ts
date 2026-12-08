import { DateTime } from 'luxon';
import OnArrivalWebhookLog, {
  OnArrivalWebhookEventTypeEnum,
  OnArrivalWebhookProcessingStatusEnum,
} from '#models/on_arrival_webhook_log';
import BookingTransaction, { type BookingTransactionMetaType } from '#models/booking_transaction';
import { BookingStatusEnum, CoinsEarnedStatusEnum } from '#contracts/enums/on_arrival';
import { WEBHOOK_MAX_RETRIES, WEBHOOK_RETRY_DELAY_MS } from '#contracts/constants/on_arrival';
import BookingPaymentCallbackService from '#services/booking_payment_callback_service';
import BookingPaymentService from '#services/booking_payment_service';
import OnArrivalAnalyticsService from '#services/onarrival_analytics_service';
import NovioApiClient from '#services/novio_api_client';
import OnArrivalWebhookProducer from '#producers/onarrival_webhook_producer';
import MonitoringService from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import logger from '@adonisjs/core/services/logger';

// Faithful port of customer-api's app/Queues/OnArrivalWebhookQueue.ts — the
// booking-confirmation/cancellation webhook moves here with the booking
// orchestration it drives. This closes the split-brain gap flagged during the
// payment/init migration: OnArrival's booking webhook was still looking up
// BookingTransaction rows in customer-api's local (now-orphaned, for new-flow
// bookings) table, so a real booking would get stuck at PAYMENT_SUCCESS and
// never reach SUCCESS/CONFIRMED.
//
// Durable retry restored to match the original: receiveWebhook() just
// persists the log row and enqueues it (reward-onarrival-webhook-topic,
// consumed by onarrival_webhook_handler.ts) so the HTTP response to OnArrival
// returns immediately; actual processing + the 60s-delay/WEBHOOK_MAX_RETRIES
// retry loop happens in processWithRetry(), run by the consumer.
type WebhookPayload = {
  userId?: string;
  eventType?: string;
  flightData?: {
    id?: string;
    bookingId?: string;
    tripStartDate?: string;
    tripEndDate?: string;
    orderAmount?: { paymentSummary?: { transactionId?: string } };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

const INITIAL_BOOKING_EVENTS = new Set<string>([
  OnArrivalWebhookEventTypeEnum.USER_LOADED_FLIGHT,
  OnArrivalWebhookEventTypeEnum.FLIGHT_SEARCHED,
  OnArrivalWebhookEventTypeEnum.FLIGHT_SELECTED,
  OnArrivalWebhookEventTypeEnum.FLIGHT_CONFIRMED,
  OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_INITIATED,
  OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_INITIATED,
  OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_COMPLETED,
]);

class OnArrivalWebhookService {
  public async receiveWebhook(
    webhookData: WebhookPayload,
  ): Promise<{ success: true; message: string; webhookLogId: number }> {
    const eventType = webhookData.eventType || null;
    const onArrivalOrderId = webhookData.flightData?.id || null;

    let customerId: number | undefined;
    if (webhookData.userId) {
      const customer = await NovioApiClient.getCustomerByCode(webhookData.userId);
      customerId = customer?.customerId;
    }

    const webhookLog = await OnArrivalWebhookLog.create({
      eventType,
      onArrivalOrderId,
      customerId,
      payload: webhookData,
      retryCount: 0,
      processed: false,
      processingStatus: OnArrivalWebhookProcessingStatusEnum.RECEIVED,
      error: false,
    });

    try {
      await OnArrivalWebhookProducer.send({ onArrivalWebhookLogId: webhookLog.id });
    } catch (error) {
      logger.error(
        { err: error, webhookLogId: webhookLog.id },
        `[OnArrivalWebhookService] Failed to enqueue webhookLogId ${webhookLog.id}`,
      );
      throw error;
    }

    return { success: true, message: 'Webhook received successfully', webhookLogId: webhookLog.id };
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Entry point for onarrival_webhook_handler.ts — runs the full attempt +
  // 60s-delay retry loop (up to WEBHOOK_MAX_RETRIES) before giving up,
  // matching customer-api's original OnArrivalWebhookQueue.process()/retry().
  public async processWithRetry(webhookLogId: number): Promise<void> {
    const webhookLog = await OnArrivalWebhookLog.find(webhookLogId);
    if (!webhookLog) {
      return;
    }
    if (webhookLog.processed) {
      return; // Already processed — guards against a duplicate Kafka redelivery.
    }

    try {
      await this.process(webhookLog);
    } catch {
      const retryCount = webhookLog.retryCount || 0;
      if (retryCount >= WEBHOOK_MAX_RETRIES) {
        await webhookLog.merge({ processingStatus: OnArrivalWebhookProcessingStatusEnum.PERMANENTLY_FAILED }).save();
        return;
      }
      await this.delay(WEBHOOK_RETRY_DELAY_MS);
      await this.processWithRetry(webhookLogId);
    }
  }

  private async findBookingTransaction(webhookLog: OnArrivalWebhookLog): Promise<BookingTransaction | null> {
    const customerId = webhookLog.customerId;
    if (!customerId) {
      return null;
    }

    const payload = webhookLog.payload as WebhookPayload;
    const webhookTransactionId = payload?.flightData?.orderAmount?.paymentSummary?.transactionId;
    const onArrivalOrderId = payload?.flightData?.id;

    if (webhookTransactionId) {
      const byUtr = await BookingTransaction.query()
        .where('utr', webhookTransactionId)
        .where('customerId', customerId)
        .first();
      if (byUtr) {
        return byUtr;
      }
    }

    if (onArrivalOrderId) {
      return BookingTransaction.query()
        .where('onArrivalOrderId', onArrivalOrderId)
        .where('customerId', customerId)
        .orderBy('createdAt', 'desc')
        .first();
    }

    return null;
  }

  private async process(webhookLog: OnArrivalWebhookLog): Promise<void> {
    const startTime = process.hrtime.bigint();
    try {
      const payload = webhookLog.payload as WebhookPayload;
      const eventType = webhookLog.eventType as OnArrivalWebhookEventTypeEnum;

      switch (eventType) {
        case OnArrivalWebhookEventTypeEnum.USER_LOADED_FLIGHT:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_SEARCHED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_SELECTED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_CONFIRMED:
          // Analytics-only events — no booking-state action needed.
          break;

        case OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_INITIATED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_INITIATED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_COMPLETED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_FAILED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_CANCELLED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_INITIATED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_SUCCESS:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_FAILED: {
          const bookingTransaction = await this.findBookingTransaction(webhookLog);
          if (bookingTransaction) {
            await webhookLog.merge({ bookingTransactionId: bookingTransaction.id }).save();
          }
          break;
        }

        case OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_SUCCESS:
          await this.handleBookingSuccess(webhookLog, payload);
          break;

        case OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_FAILED: {
          const bookingTransaction = await this.findBookingTransaction(webhookLog);
          if (bookingTransaction) {
            bookingTransaction.meta = {
              ...bookingTransaction.getMeta(),
              failureReason: 'Flight booking failed by OnArrival',
            } as BookingTransactionMetaType;
            await bookingTransaction.save();
            await webhookLog.merge({ bookingTransactionId: bookingTransaction.id }).save();
          }
          break;
        }

        case OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_CANCELLED:
          await this.handleBookingCancelled(webhookLog);
          break;

        case OnArrivalWebhookEventTypeEnum.FLIGHT_RESCHEDULE_REQUESTED:
        case OnArrivalWebhookEventTypeEnum.FLIGHT_RESCHEDULED:
          await this.handleRescheduleEvent(webhookLog, payload);
          break;

        default:
          logger.warn(
            { webhookLogId: webhookLog.id, eventType },
            `[OnArrivalWebhookService] Unknown webhook event type received: ${eventType}`,
          );
          await webhookLog.merge({ errorDetails: `Unknown event type: ${eventType}. Processed successfully.` }).save();
          break;
      }

      await this.emitAnalyticsEvents(webhookLog);

      await webhookLog
        .merge({
          processed: true,
          processedAt: DateTime.local().toUTC(),
          processingStatus: OnArrivalWebhookProcessingStatusEnum.PROCESSED,
          error: false,
        })
        .save();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_INCOMING_WEBHOOK,
        status: 'success',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        payload: { customerId: webhookLog.customerId, webhookPayload: webhookLog.payload },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await webhookLog
        .merge({
          error: true,
          errorAt: DateTime.local().toUTC(),
          errorDetails: errorMessage,
          retryCount: (webhookLog.retryCount || 0) + 1,
          processingStatus: OnArrivalWebhookProcessingStatusEnum.FAILED,
        })
        .save();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_INCOMING_WEBHOOK,
        status: 'error',
        responseTime: Math.round(Number(process.hrtime.bigint() - startTime) / 1000000),
        error: { message: errorMessage },
        payload: { customerId: webhookLog.customerId, webhookPayload: webhookLog.payload },
      });
      throw error;
    }
  }

  private async handleBookingSuccess(webhookLog: OnArrivalWebhookLog, payload: WebhookPayload): Promise<void> {
    const customerId = webhookLog.customerId;
    if (!customerId) {
      throw new Error('Missing customerId in webhook');
    }

    const flightData = payload.flightData;
    const bookingId = flightData?.bookingId;
    const tripEndDate = flightData?.tripEndDate;

    const bookingTransaction = await this.findBookingTransaction(webhookLog);
    if (!bookingTransaction) {
      throw new Error(`Booking transaction not found for customerId: ${customerId}`);
    }

    bookingTransaction.flightDetails = flightData ?? {};
    if (tripEndDate) {
      bookingTransaction.fulfillmentDate = DateTime.fromISO(tripEndDate);
    }
    await bookingTransaction.save();

    const referenceId = bookingId || String(bookingTransaction.onArrivalOrderId);
    await BookingPaymentCallbackService.handleBookingConfirmation(bookingTransaction.id, referenceId);

    await webhookLog.merge({ bookingTransactionId: bookingTransaction.id }).save();

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_BOOKING_SUCCESS_WEBHOOK,
      status: 'success',
      payload: {
        customerId: webhookLog.customerId,
        bookingTransactionId: bookingTransaction.id,
        orderId: bookingTransaction.onArrivalOrderId,
        bookingId,
        webhookLogId: webhookLog.id,
      },
    });
  }

  private async handleBookingCancelled(webhookLog: OnArrivalWebhookLog): Promise<void> {
    const cancellationReason = 'Flight booking cancelled by Customer';
    const bookingTransaction = await this.findBookingTransaction(webhookLog);
    if (!bookingTransaction) {
      throw new Error(`Booking transaction not found for customerId: ${webhookLog.customerId}`);
    }

    if (bookingTransaction.bookingStatus === BookingStatusEnum.CONFIRMED) {
      await BookingPaymentCallbackService.handleBookingCancellation(bookingTransaction.id, cancellationReason);
    } else {
      bookingTransaction.meta = {
        ...bookingTransaction.getMeta(),
        bookingCancelledAt: new Date().toISOString(),
        cancellationReason,
      } as BookingTransactionMetaType;
      await bookingTransaction.save();
    }

    await webhookLog.merge({ bookingTransactionId: bookingTransaction.id }).save();

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_BOOKING_CANCELLED_WEBHOOK,
      status: 'success',
      payload: {
        customerId: webhookLog.customerId,
        bookingTransactionId: bookingTransaction.id,
        cancellationReason,
        webhookLogId: webhookLog.id,
      },
    });
  }

  private async handleRescheduleEvent(webhookLog: OnArrivalWebhookLog, payload: WebhookPayload): Promise<void> {
    const bookingTransaction = await this.findBookingTransaction(webhookLog);
    if (!bookingTransaction) {
      return;
    }

    const flightData = payload?.flightData;
    const rescheduledTripStartDate = flightData?.tripStartDate;
    const rescheduledTripEndDate = flightData?.tripEndDate;

    if (rescheduledTripEndDate) {
      const newFulfillmentDate = DateTime.fromISO(rescheduledTripEndDate);
      if (newFulfillmentDate.isValid) {
        bookingTransaction.fulfillmentDate = newFulfillmentDate;
        if (bookingTransaction.coinsEarnedStatus !== CoinsEarnedStatusEnum.CREDITED) {
          bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.PENDING;
        }
      }
    }

    bookingTransaction.meta = {
      ...bookingTransaction.getMeta(),
      rescheduled: true,
      rescheduledAt: DateTime.now().toISO(),
      rescheduledWebhookLogId: webhookLog.id,
      rescheduledTripStartDate,
      rescheduledTripEndDate,
    } as BookingTransactionMetaType;

    await bookingTransaction.save();
    await webhookLog.merge({ bookingTransactionId: bookingTransaction.id }).save();

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_BOOKING_RESCHEDULE_WEBHOOK,
      status: 'success',
      payload: {
        customerId: webhookLog.customerId,
        bookingTransactionId: bookingTransaction.id,
        rescheduledTripStartDate,
        rescheduledTripEndDate,
        webhookLogId: webhookLog.id,
      },
    });
  }

  private async getFirstBookingFlag(customerId: number, excludeBookingTransactionId?: number): Promise<'Yes' | 'No'> {
    const count = await BookingTransaction.countCompletedBookings(customerId, excludeBookingTransactionId);
    return count === 0 ? 'Yes' : 'No';
  }

  private async emitAnalyticsEvents(webhookLog: OnArrivalWebhookLog): Promise<void> {
    const customerId = webhookLog.customerId;
    if (!customerId) {
      return;
    }

    const eventType = webhookLog.eventType as string;
    const cleverTapEnum = OnArrivalAnalyticsService.getCleverTapEventEnum(eventType);
    const mixPanelEnum = OnArrivalAnalyticsService.getMixPanelEventEnum(eventType);
    if (!cleverTapEnum || !mixPanelEnum) {
      return;
    }

    await webhookLog.refresh();

    let firstBooking: 'Yes' | 'No' | undefined;
    if (INITIAL_BOOKING_EVENTS.has(eventType)) {
      firstBooking = await this.getFirstBookingFlag(customerId, webhookLog.bookingTransactionId ?? undefined);
    }

    let failureReason: string | undefined;
    if (eventType === OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_FAILED && webhookLog.bookingTransactionId) {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', webhookLog.bookingTransactionId)
        .preload('paymentTransaction')
        .first();
      if (bookingTransaction?.paymentTransaction) {
        failureReason = BookingPaymentService.resolvePaymentFailureReason(bookingTransaction.paymentTransaction);
      }
    }

    const PII_FIELDS = [
      'name',
      'email',
      'phone',
      'mobile',
      'passenger',
      'passengers',
      'contactNumber',
      'emailId',
      'firstName',
      'lastName',
      'address',
    ];
    const sanitizePayload = (obj: Record<string, unknown>): Record<string, unknown> => {
      const result: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj)) {
        if (PII_FIELDS.some((f) => key.toLowerCase().includes(f.toLowerCase()))) {
          continue;
        }
        result[key] = value;
      }
      return result;
    };

    const eventProperties: Record<string, unknown> = {
      webhook_body:
        typeof webhookLog.payload === 'object' && webhookLog.payload
          ? sanitizePayload(webhookLog.payload as Record<string, unknown>)
          : webhookLog.payload,
      ...(failureReason ? { failureReason } : {}),
      ...(firstBooking !== undefined ? { firstBooking } : {}),
    };

    await OnArrivalAnalyticsService.emitWebhookEvent(eventType, customerId, eventType, eventProperties);
  }
}

export default new OnArrivalWebhookService();
