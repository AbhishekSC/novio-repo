import { BaseKafkaConsumer } from './base_kafka_consumer.ts';
import { KafkaGroupId } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import { Logger } from '@adonisjs/core/logger';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

export class CoreGroupConsumer extends BaseKafkaConsumer {
  public static readonly logger = new Logger({
    level: 'info',
    enabled: true,
    base: {
      code: MonitoringCode.NOVIO_NOTIFICATION_CONSUMER,
    },
  });

  private readonly handlerMap: Map<string, KafkaTopicHandler> = new Map();

  constructor(handlers: KafkaTopicHandler[]) {
    super(KafkaGroupId.NOVIO_NOTIFICATION_GROUP);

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
      CoreGroupConsumer.logger.warn({ payload }, `No registered handler found for topic: ${topic}`);
      return true;
    }

    return await handler.process(payload);
  }
}
