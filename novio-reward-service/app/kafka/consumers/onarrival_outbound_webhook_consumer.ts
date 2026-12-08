import { BaseKafkaConsumer } from './base_kafka_consumer.ts';
import { KafkaGroupId } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import logger from '@adonisjs/core/services/logger';

// Dedicated isolated consumer group — see KafkaGroupId.ONARRIVAL_OUTBOUND_WEBHOOK_GROUP's
// own comment for why this can't share NOVIO_REWARD_GROUP with every other topic.
export class OnArrivalOutboundWebhookConsumer extends BaseKafkaConsumer {
  private readonly handler: KafkaTopicHandler;

  constructor(handler: KafkaTopicHandler) {
    super(KafkaGroupId.ONARRIVAL_OUTBOUND_WEBHOOK_GROUP);
    this.handler = handler;
  }

  protected get topics(): string[] {
    return [this.handler.topic];
  }

  protected get fromBeginning(): boolean {
    return true;
  }

  protected async process(topic: string, payload: Record<string, unknown>): Promise<boolean> {
    if (topic !== this.handler.topic) {
      logger.warn({ topic, expected: this.handler.topic }, `Unexpected topic on OnArrivalOutboundWebhookConsumer: ${topic}`);
      return true;
    }

    return await this.handler.process(payload);
  }
}
