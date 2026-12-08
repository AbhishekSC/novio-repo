import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';

export type OnArrivalNotificationProducerPayload = { onArrivalNotificationLogId: number };

class OnArrivalNotificationProducer extends BaseKafkaProducer {
  public async send(payload: OnArrivalNotificationProducerPayload): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.ONARRIVAL_NOTIFICATION, payload);
  }
}

export default new OnArrivalNotificationProducer();
