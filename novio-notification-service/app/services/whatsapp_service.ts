import { type NotificationMessage } from '../../contracts/types/core.ts';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import WhatsappNotificationService from '#libraries/whatsapp/index';

class WhatsappService {
  public async send(data: NotificationMessage): Promise<void> {
    if (data.channel === NotificationChannelEnum.WHATSAPP) {
      const { payload, novioCode, eventId, idempotencyKey, timestamp, version, retry } = data;
      await WhatsappNotificationService.send({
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

export default new WhatsappService();
