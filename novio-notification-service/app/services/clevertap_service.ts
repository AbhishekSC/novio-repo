import { type NotificationMessage } from '../../contracts/types/core.ts';
import CleverTapEventService from '#libraries/clevertap/index';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';

class CleverTapService {
  public async sendEvent(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.CLEVER_TAP) {
      const { novioCode, eventId, idempotencyKey, timestamp, payload, version, retry } = data;
      const { eventPayload, profilePayload } = payload;
      const notificationRequest = data as unknown as Record<string, unknown>;
      if (eventPayload) {
        await CleverTapEventService.uploadEvent({
          payload: eventPayload,
          novioCode,
          eventId,
          idempotencyKey,
          timestamp: Math.ceil(timestamp),
          version,
          retry,
          notificationRequest,
        });
      }
      if (profilePayload) {
        await CleverTapEventService.uploadProfile({
          payload: profilePayload,
          novioCode,
          eventId,
          idempotencyKey,
          timestamp: Math.ceil(timestamp),
          version,
          retry,
          notificationRequest,
        });
      }
    }
  }
}

export default new CleverTapService();
