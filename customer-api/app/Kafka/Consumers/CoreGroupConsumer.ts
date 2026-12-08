import { BaseKafkaConsumer } from 'App/Kafka/KafkaConsumer';
import { KafkaGroupId } from 'App/Kafka/contract/enum/index';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';

export class CoreGroupConsumer extends BaseKafkaConsumer {
  private readonly handlerMap: Map<string, KafkaTopicHandler> = new Map();

  constructor(handlers: KafkaTopicHandler[]) {
    super(KafkaGroupId.NOVIO_CORE_GROUP);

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
      console.warn(`No registered handler found for topic: ${topic}`);
      return true;
    }

    return await handler.process(payload);
  }
}
