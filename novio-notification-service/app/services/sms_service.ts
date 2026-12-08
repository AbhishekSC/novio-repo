import { type NotificationMessage } from '../../contracts/types/core.ts';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import SmsNotificationService from '#libraries/sms/index';

class SmsService {
  public async send(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.SMS) {
      const { payload, novioCode, eventId, idempotencyKey, timestamp, version, retry } = data;
      await SmsNotificationService.send({
        payload,
        novioCode,
        eventId,
        idempotencyKey,
        timestamp,
        version,
        retry,
        notificationRequest: data as unknown as Record<string, unknown>,
      });
    }
  }
}

export default new SmsService();
