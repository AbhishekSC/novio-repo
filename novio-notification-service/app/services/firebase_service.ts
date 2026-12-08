import { type NotificationMessage } from '../../contracts/types/core.ts';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import FirebaseNotificationService from '#libraries/firebase/index';

class FirebaseService {
  public async sendNotification(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.FIREBASE) {
      const { payload, novioCode, eventId, idempotencyKey, timestamp, version, retry } = data;
      await FirebaseNotificationService.sendNotification({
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

export default new FirebaseService();
