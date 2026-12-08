/* eslint-disable @typescript-eslint/no-explicit-any */
import { DateTime } from 'luxon';
import OnArrivalNotificationLog, {
  OnArrivalNotificationProcessingStatusEnum,
} from '#models/on_arrival_notification_log';
import BookingTransaction, { type BookingTransactionMetaType } from '#models/booking_transaction';
import { NotificationTypeEnum, TripTypeEnum } from '#contracts/enums/on_arrival';
import { CleverTapEventEnum } from '#contracts/enums/analytics';
import { WEBHOOK_MAX_RETRIES, WEBHOOK_RETRY_DELAY_MS } from '#contracts/constants/on_arrival';
import OnArrivalAnalyticsService from '#services/onarrival_analytics_service';
import NovioApiClient from '#services/novio_api_client';
import OnArrivalNotificationProducer from '#producers/onarrival_notification_producer';
import MonitoringService from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import logger from '@adonisjs/core/services/logger';

// Faithful port of customer-api's app/Queues/OnArrivalNotificationQueue.ts.
// Durable retry restored to match the original — same pattern as
// onarrival_webhook_service.ts: receiveNotification() just persists + enqueues
// (reward-onarrival-notification-topic), processWithRetry() does the actual
// work + 60s-delay/WEBHOOK_MAX_RETRIES retry loop in the consumer.
type NotificationPayload = {
  userId?: string;
  notificationType?: string;
  notificationId?: string;
  code?: string;
  commonClientNotificationData?: {
    orderId?: string;
    bookingId?: string;
    eticketDownloadLink?: string;
    invoiceDownloadLink?: string;
  };

  [key: string]: any;
};

class OnArrivalNotificationService {
  public async receiveNotification(
    notificationData: NotificationPayload,
  ): Promise<{ success: true; message: string; notificationLogId: number }> {
    const notificationType = notificationData.notificationType || null;
    const notificationId = notificationData.notificationId || null;

    let customerId: number | undefined;
    if (notificationData.userId) {
      const customer = await NovioApiClient.getCustomerByCode(notificationData.userId);
      customerId = customer?.customerId;
    }

    const notificationLog = await OnArrivalNotificationLog.create({
      notificationType,
      notificationId,
      customerId,
      payload: notificationData,
      retryCount: 0,
      processed: false,
      processingStatus: OnArrivalNotificationProcessingStatusEnum.RECEIVED,
      error: false,
    });

    try {
      await OnArrivalNotificationProducer.send({ onArrivalNotificationLogId: notificationLog.id });
    } catch (error) {
      logger.error(
        { err: error, notificationLogId: notificationLog.id },
        `[OnArrivalNotificationService] Failed to enqueue notificationLogId ${notificationLog.id}`,
      );
      throw error;
    }

    return {
      success: true,
      message: 'Notification received successfully',
      notificationLogId: notificationLog.id,
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Entry point for onarrival_notification_handler.ts.
  public async processWithRetry(notificationLogId: number): Promise<void> {
    const notificationLog = await OnArrivalNotificationLog.find(notificationLogId);
    if (!notificationLog) {
      return;
    }
    if (notificationLog.processed) {
      return;
    }

    try {
      await this.process(notificationLog);
    } catch {
      const retryCount = notificationLog.retryCount || 0;
      if (retryCount >= WEBHOOK_MAX_RETRIES) {
        await notificationLog
          .merge({ processingStatus: OnArrivalNotificationProcessingStatusEnum.PERMANENTLY_FAILED })
          .save();
        return;
      }
      await this.delay(WEBHOOK_RETRY_DELAY_MS);
      await this.processWithRetry(notificationLogId);
    }
  }

  private buildLegRoute(flight?: { departure?: string; arrival?: string }): string {
    const origin = flight?.departure ?? '';
    const destination = flight?.arrival ?? '';
    return origin && destination ? `${origin} → ${destination}` : origin || destination || '';
  }

  private buildLegDate(flight?: { segments?: Array<Record<string, any>> }): string {
    const firstSegment = flight?.segments?.[0] as { departure?: { date?: string } } | undefined;
    return firstSegment?.departure?.date ?? '';
  }

  private async process(notificationLog: OnArrivalNotificationLog): Promise<void> {
    try {
      const payload = notificationLog.payload as NotificationPayload;
      const notificationType = notificationLog.notificationType;
      const commonData = payload.commonClientNotificationData || {};

      if (commonData.orderId) {
        const bookingTransaction = await BookingTransaction.query()
          .where('onArrivalOrderId', commonData.orderId)
          .first();

        if (bookingTransaction) {
          await notificationLog.merge({ bookingTransactionId: bookingTransaction.id }).save();

          const meta = bookingTransaction.getMeta();
          meta.notifications = meta.notifications || [];
          meta.notifications.push({
            notificationId: notificationLog.notificationId,
            notificationType,
            receivedAt: DateTime.local().toISO(),
            eticketDownloadLink: commonData?.eticketDownloadLink,
            invoiceDownloadLink: commonData?.invoiceDownloadLink,
          });

          await bookingTransaction.merge({ meta: meta as BookingTransactionMetaType }).save();

          switch (notificationType) {
            case NotificationTypeEnum.TICKET_GENERATED: {
              if (commonData?.eticketDownloadLink) {
                meta.eticketDownloadLink = commonData.eticketDownloadLink;
                await bookingTransaction.merge({ meta: meta as BookingTransactionMetaType }).save();
              }

              const flightDetails = bookingTransaction.flightDetails || {};
              const flights = flightDetails.flights ?? [];
              const tripType = flightDetails.tripType ?? '';

              const route = flights
                .map((f: any) => this.buildLegRoute(f))
                .filter(Boolean)
                .join(', ');
              const pnr = [...new Set(flights.map((f: any) => f.pnrNumber).filter(Boolean))].join(', ');
              const name = flightDetails.contactDetails
                ? `${flightDetails.contactDetails.firstName ?? ''} ${flightDetails.contactDetails.lastName ?? ''}`.trim()
                : '';
              const dateOfTravel = bookingTransaction.dateOfTravel
                ? bookingTransaction.dateOfTravel.toFormat('yyyy-MM-dd')
                : this.buildLegDate(flights[0]);

              const roundTripLegs =
                tripType === TripTypeEnum.ROUND_TRIP
                  ? {
                      onwardFlight: flights.find((f: any) => f.departureType === 'ONWARD') ?? flights[0],
                      returnFlight: flights.find((f: any) => f.departureType === 'RETURN') ?? flights[1],
                    }
                  : null;

              const firstBookingCount = await BookingTransaction.countCompletedBookings(
                bookingTransaction.customerId,
                bookingTransaction.id,
              );
              const firstBooking = firstBookingCount === 0 ? 'Yes' : 'No';

              const ticketEventData = {
                eticketDownloadLink: commonData.eticketDownloadLink ?? '',
                name,
                bookingId: commonData.bookingId ?? '',
                pnr,
                amountPaid: bookingTransaction.finalAmount ?? 0,
                route,
                dateOfTravel,
                firstBooking,
                tripType,
                ...(roundTripLegs
                  ? {
                      onwardRoute: this.buildLegRoute(roundTripLegs.onwardFlight),
                      onwardPnr: roundTripLegs.onwardFlight?.pnrNumber ?? '',
                      onwardDate: this.buildLegDate(roundTripLegs.onwardFlight) || dateOfTravel,
                      returnRoute: this.buildLegRoute(roundTripLegs.returnFlight),
                      returnPnr: roundTripLegs.returnFlight?.pnrNumber ?? '',
                      returnDate: this.buildLegDate(roundTripLegs.returnFlight),
                    }
                  : {}),
              };

              if (bookingTransaction.customerId) {
                // send() dispatches to both MixPanel and CleverTap in one call —
                // both vendors' ON_ARRIVAL_TICKET_GENERATED enum values are the
                // same string literal, so one eventName covers both.
                await OnArrivalAnalyticsService.send(
                  bookingTransaction.customerId,
                  CleverTapEventEnum.ON_ARRIVAL_TICKET_GENERATED,
                  ticketEventData,
                );
              }
              break;
            }

            case NotificationTypeEnum.INVOICE_GENERATED:
              if (commonData?.invoiceDownloadLink) {
                meta.invoiceDownloadLink = commonData.invoiceDownloadLink;
                await bookingTransaction.merge({ meta: meta as BookingTransactionMetaType }).save();
              }
              break;

            case NotificationTypeEnum.CANCELLED_REFUNDABLE:
            case NotificationTypeEnum.CANCELLED_NON_REFUNDABLE:
            case NotificationTypeEnum.BOOKING_FAILED:
              meta.bookingStatus = notificationType;
              await bookingTransaction.merge({ meta: meta as BookingTransactionMetaType }).save();
              break;

            default:
              break;
          }
        }
      }

      await notificationLog
        .merge({
          processed: true,
          processedAt: DateTime.local().toUTC(),
          processingStatus: OnArrivalNotificationProcessingStatusEnum.PROCESSED,
        })
        .save();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_INCOMING_NOTIFICATION,
        status: 'success',
        payload: {
          customerId: notificationLog.customerId,
          webhookPayload: notificationLog.payload,
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await notificationLog
        .merge({
          retryCount: (notificationLog.retryCount || 0) + 1,
          processingStatus: OnArrivalNotificationProcessingStatusEnum.FAILED,
          error: true,
          errorAt: DateTime.local().toUTC(),
          errorDetails: errorMessage,
        })
        .save();

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_INCOMING_NOTIFICATION,
        status: 'error',
        error: { message: errorMessage },
        payload: {
          customerId: notificationLog.customerId,
          webhookPayload: notificationLog.payload,
        },
      });
      throw error;
    }
  }
}

export default new OnArrivalNotificationService();
