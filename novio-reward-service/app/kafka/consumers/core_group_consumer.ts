import { BaseKafkaConsumer } from './base_kafka_consumer.ts';
import { KafkaGroupId } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import logger from '@adonisjs/core/services/logger';

export class CoreGroupConsumer extends BaseKafkaConsumer {
  private readonly handlerMap: Map<string, KafkaTopicHandler> = new Map();

  constructor(groupId: KafkaGroupId, handlers: KafkaTopicHandler[]) {
    super(groupId);

    for (const handler of handlers) {
      this.handlerMap.set(handler.topic, handler);
    }
  }

  protected get topics(): string[] {
    return Array.from(this.handlerMap.keys());
  }

  protected get fromBeginning(): boolean {
    return true;
  }

  protected async process(topic: string, payload: Record<string, unknown>): Promise<boolean> {
    const handler = this.handlerMap.get(topic);

    if (!handler) {
      logger.warn({ topic }, `No registered handler found for topic: ${topic}`);
      return true;
    }

    return await handler.process(payload);
  }
}
