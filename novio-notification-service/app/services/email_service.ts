import { type NotificationMessage } from '../../contracts/types/core.ts';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import EmailNotificationService from '#libraries/email/index';

class EmailService {
  public async send(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.EMAIL) {
      const { payload, novioCode, eventId, idempotencyKey, timestamp, version, retry } = data;
      await EmailNotificationService.send({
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

export default new EmailService();
