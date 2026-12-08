import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';

export type OnArrivalWebhookProducerPayload = { onArrivalWebhookLogId: number };

class OnArrivalWebhookProducer extends BaseKafkaProducer {
  public async send(payload: OnArrivalWebhookProducerPayload): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.ONARRIVAL_WEBHOOK, payload);
  }
}

export default new OnArrivalWebhookProducer();
