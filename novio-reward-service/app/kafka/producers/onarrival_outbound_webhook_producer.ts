import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';

export type OnArrivalOutboundWebhookProducerPayload = { onArrivalOutboundWebhookLogId: number };

class OnArrivalOutboundWebhookProducer extends BaseKafkaProducer {
  public async send(payload: OnArrivalOutboundWebhookProducerPayload): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.ONARRIVAL_OUTBOUND_WEBHOOK, payload);
  }
}

export default new OnArrivalOutboundWebhookProducer();
