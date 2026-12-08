import { BaseKafkaConsumer } from './base_kafka_consumer.ts';
import { KafkaGroupIdEnum } from '#contracts/constants/kafka';
import { type KafkaTopicHandler, type NovioLoggingPayload } from '#types/core';

export class CoreGroupConsumer extends BaseKafkaConsumer {
  private readonly handlerMap: Map<string, KafkaTopicHandler> = new Map();

  constructor(handlers: KafkaTopicHandler[]) {
    super(KafkaGroupIdEnum.NOVIO_LOGGING_GROUP);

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

  protected async process(topic: string, payload: NovioLoggingPayload): Promise<boolean> {
    const handler = this.handlerMap.get(topic);

    if (!handler) {
      console.warn(`No registered handler found for topic: ${topic}`);
      return true;
    }

    return await handler.process(payload);
  }
}
