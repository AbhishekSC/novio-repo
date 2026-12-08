import { type Kafka } from 'kafkajs';
import { BaseKafkaProducer } from './base_kafka_producer.ts';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { type KafkaApplicationLogPayload } from '#types/core';
import { kafkaClient } from '#config/kafka';

class ApplicationLogProducer extends BaseKafkaProducer {
  constructor(kafka: Kafka = kafkaClient) {
    super(kafka);
  }

  protected get topics(): KafkaTopicEnum[] {
    return [KafkaTopicEnum.NovioLogging];
  }

  public async publishLog(payload: KafkaApplicationLogPayload): Promise<void> {
    await this.publish(KafkaTopicEnum.NovioLogging, payload as unknown as Record<string, unknown>);
  }
}

export default new ApplicationLogProducer();
