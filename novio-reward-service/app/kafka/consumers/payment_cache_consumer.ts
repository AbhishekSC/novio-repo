import { BaseKafkaConsumer } from './base_kafka_consumer.ts';
import { KafkaGroupId } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import logger from '@adonisjs/core/services/logger';

export class PaymentCacheConsumer extends BaseKafkaConsumer {
  private readonly handler: KafkaTopicHandler;

  constructor(handler: KafkaTopicHandler) {
    // Dedicated isolated consumer group for cache sync!
    super(KafkaGroupId.PAYMENT_CACHE_GROUP);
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
      logger.warn({ topic, expected: this.handler.topic }, `Unexpected topic on PaymentCacheConsumer: ${topic}`);
      return true;
    }

    return await this.handler.process(payload);
  }
}
