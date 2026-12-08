import { type Kafka } from 'kafkajs';
import { BaseKafkaProducer } from './base_kafka_producer.ts';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { type DlqMessage } from '#types/core';
import { kafkaClient } from '#config/kafka';

class DlqProducer extends BaseKafkaProducer {
  constructor(kafka: Kafka = kafkaClient) {
    super(kafka);
  }

  protected get topics(): KafkaTopicEnum[] {
    return [KafkaTopicEnum.NovioLoggingDlq];
  }

  /**
   * Unified method to send single or multiple messages to the DLQ topic.
   */
  public async sendToDlq(messages: DlqMessage | DlqMessage[]): Promise<void> {
    const batch = Array.isArray(messages) ? messages : [messages];
    if (batch.length === 0) {
      return;
    }

    await this.publishBatch(KafkaTopicEnum.NovioLoggingDlq, batch as unknown as Record<string, unknown>[]);
  }
}

export default new DlqProducer();
