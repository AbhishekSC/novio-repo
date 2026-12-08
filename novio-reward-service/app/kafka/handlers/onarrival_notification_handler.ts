import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import OnArrivalNotificationService from '#services/onarrival_notification_service';

export class OnArrivalNotificationHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.ONARRIVAL_NOTIFICATION;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const onArrivalNotificationLogId = rawPayload.onArrivalNotificationLogId as number | undefined;
    if (!onArrivalNotificationLogId) {
      return true;
    }

    await OnArrivalNotificationService.processWithRetry(onArrivalNotificationLogId);
    return true;
  }
}
