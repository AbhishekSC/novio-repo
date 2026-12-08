import { randomUUID } from 'node:crypto';
import TriggerEvent from '#libraries/mixpanel/trigger_event';
import UploadEvent from '#libraries/clevertap/upload_event';
import { CleverTapEventEnum, MixPanelEventsEnum } from '#contracts/enums/analytics';
import { OnArrivalWebhookEventTypeEnum } from '#models/on_arrival_webhook_log';
import NovioApiClient from '#services/novio_api_client';
import logger from '@adonisjs/core/services/logger';

// Ported from customer-api's handleOnArrivalWebhook() on both
// app/Libraries/MixPanel/index.ts and app/Libraries/CleverTap/index.ts, plus
// OnArrivalWebhookQueue.ts's event-enum mapping tables — ONLY the OnArrival
// slice of those 3,247/~1,700-line god-class dispatchers. Everything else in
// those files (UPI, DCB, SBM, referrals, ...) stays in customer-api; this
// service never imports or re-implements any of it.
//
// Known simplification vs. the original: real-time direct API calls instead
// of a durable Kafka-backed queue + log table (CleverTapQueueLog/
// MixPanelQueueLog) with retries. Same precedent as
// onarrival_outbound_webhook_service.ts — analytics delivery failure must
// never block booking-state processing, so failures here are swallowed and
// logged, not retried. Revisit if OnArrival analytics fidelity becomes
// business-critical.
const CLEVERTAP_EVENT_MAP: Partial<Record<OnArrivalWebhookEventTypeEnum, CleverTapEventEnum>> = {
  [OnArrivalWebhookEventTypeEnum.USER_LOADED_FLIGHT]: CleverTapEventEnum.ON_ARRIVAL_USER_LOADED_FLIGHT,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_SEARCHED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_SEARCHED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_SELECTED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_SELECTED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_CONFIRMED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_CONFIRMED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_INITIATED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_INITIATED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_INITIATED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_INITIATED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_COMPLETED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_COMPLETED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_FAILED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_FAILED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_CANCELLED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_CANCELLED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_SUCCESS]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_SUCCESS,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_FAILED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_FAILED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_CANCELLED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_CANCELLED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_RESCHEDULE_REQUESTED]:
    CleverTapEventEnum.ON_ARRIVAL_FLIGHT_RESCHEDULE_REQUESTED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_RESCHEDULED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_RESCHEDULED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_INITIATED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_REFUND_INITIATED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_SUCCESS]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_REFUND_SUCCESS,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_FAILED]: CleverTapEventEnum.ON_ARRIVAL_FLIGHT_REFUND_FAILED,
};

const MIXPANEL_EVENT_MAP: Partial<Record<OnArrivalWebhookEventTypeEnum, MixPanelEventsEnum>> = {
  [OnArrivalWebhookEventTypeEnum.USER_LOADED_FLIGHT]: MixPanelEventsEnum.ON_ARRIVAL_USER_LOADED_FLIGHT,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_SEARCHED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_SEARCHED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_SELECTED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_SELECTED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_CONFIRMED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_CONFIRMED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_INITIATED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_INITIATED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_INITIATED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_INITIATED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_COMPLETED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_COMPLETED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_FAILED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_FAILED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_PAYMENT_CANCELLED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_CANCELLED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_SUCCESS]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_SUCCESS,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_FAILED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_FAILED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_BOOKING_CANCELLED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_CANCELLED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_RESCHEDULE_REQUESTED]:
    MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_RESCHEDULE_REQUESTED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_RESCHEDULED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_RESCHEDULED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_INITIATED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_REFUND_INITIATED,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_SUCCESS]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_REFUND_SUCCESS,
  [OnArrivalWebhookEventTypeEnum.FLIGHT_REFUND_FAILED]: MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_REFUND_FAILED,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function flattenObject(obj: Record<string, any>, prefix = '', result: Record<string, any> = {}): Record<string, any> {
  for (const key in obj) {
    const value = obj[key];
    const newKey = prefix ? `${prefix}_${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      flattenObject(value, newKey, result);
    } else if (Array.isArray(value)) {
      result[newKey] = JSON.stringify(value);
    } else {
      result[newKey] = value;
    }
  }
  return result;
}

class OnArrivalAnalyticsService {
  public getCleverTapEventEnum(eventType: string): CleverTapEventEnum | null {
    return CLEVERTAP_EVENT_MAP[eventType as OnArrivalWebhookEventTypeEnum] ?? null;
  }

  public getMixPanelEventEnum(eventType: string): MixPanelEventsEnum | null {
    return MIXPANEL_EVENT_MAP[eventType as OnArrivalWebhookEventTypeEnum] ?? null;
  }

  // Fires both vendor events for a tracked webhook eventType. No-op (silently)
  // if the eventType isn't in the tracked map, matching the original's behavior.
  public async emitWebhookEvent(
    eventType: string,
    customerId: number,
    eventName: string,
    eventProperties: Record<string, unknown>,
  ): Promise<void> {
    const cleverTapEnum = this.getCleverTapEventEnum(eventType);
    const mixPanelEnum = this.getMixPanelEventEnum(eventType);
    if (!cleverTapEnum || !mixPanelEnum) {
      return;
    }
    await this.send(customerId, eventName, eventProperties);
  }

  // Used directly by the notification handler for ON_ARRIVAL_TICKET_GENERATED,
  // which isn't keyed by OnArrivalWebhookEventTypeEnum.
  public async send(customerId: number, eventName: string, eventProperties: Record<string, unknown>): Promise<void> {
    try {
      const profile = await NovioApiClient.getCustomerProfile(customerId);
      if (!profile) {
        return;
      }

      await TriggerEvent.call({
        event: eventName,
        properties: {
          time: Math.floor(Date.now() / 1000),
          $insert_id: randomUUID(),
          distinct_id: profile.code,
          phone: profile.mobile,
          name: profile.fullName,
          ...eventProperties,
        },
      });

      await UploadEvent.call({
        identity: profile.code,
        eventName,
        eventData: {
          Phone: profile.mobile ? `+91${profile.mobile}` : undefined,
          Name: profile.fullName,
          first_name: profile.firstName,
          last_name: profile.lastName,
          ...flattenObject(eventProperties),
        },
      });
    } catch (error) {
      logger.error(
        { err: error, customerId, eventName },
        `[OnArrivalAnalyticsService] Failed to emit ${eventName} for customer ${customerId}`,
      );
    }
  }
}

export default new OnArrivalAnalyticsService();
