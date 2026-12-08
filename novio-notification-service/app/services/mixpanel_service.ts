import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { type NotificationMessage } from '../../contracts/types/core.ts';
import MixpanelEventService from '#libraries/mixpanel/index';
import _ from 'lodash';
import { type MixpanelEventType } from '#libraries/mixpanel/trigger_event/base';
import { type MixpanelEventProfileType } from '#libraries/mixpanel/trigger_profile/base';

class MixpanelService {
  public static readonly keysToRemove = [
    'mobile',
    'phone',
    'email',
    'name',
    'current_city',
    'permanent_city',
    'event_data_name',
    'agentUserName',
    'auditorUserName',
    'address',
    'dob',
  ];

  public async sendEvent(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.MIX_PANEL) {
      const { novioCode, eventId, idempotencyKey, timestamp, payload, version, retry } = data;
      const { eventPayload, profilePayload } = payload;
      const notificationRequest = data as unknown as Record<string, unknown>;

      if (eventPayload) {
        const filterData = this.filterData(eventPayload);
        await MixpanelEventService.uploadEvent({
          payload: filterData as unknown as MixpanelEventType,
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
        const filterData = this.filterData(profilePayload);
        await MixpanelEventService.uploadProfile({
          payload: filterData as unknown as MixpanelEventProfileType,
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

  private filterData(eventData: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(eventData)) {
      if (MixpanelService.keysToRemove.includes(key.toLowerCase())) {
        continue;
      }

      if (_.isPlainObject(value)) {
        data[key] = this.filterData(value as Record<string, unknown>);
      } else if (value && Array.isArray(value)) {
        data[key] = value.map((item) => (_.isObject(item) ? this.filterData(item as Record<string, unknown>) : item));
      } else {
        data[key] = value;
      }
    }

    return data;
  }
}

export default new MixpanelService();
