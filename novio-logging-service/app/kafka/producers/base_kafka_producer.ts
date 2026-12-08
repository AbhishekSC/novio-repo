import { type Kafka, type Producer, type ProducerRecord } from 'kafkajs';
import { type KafkaTopicEnum } from '#contracts/constants/kafka';

export abstract class BaseKafkaProducer {
  private isInitialized = false;

  private readonly producer: Producer;

  protected constructor(readonly kafka: Kafka) {
    this.producer = kafka.producer();
  }

  protected abstract get topics(): KafkaTopicEnum[];

  protected serialize<T>(message: T): string {
    return JSON.stringify(message);
  }

  public async connect(): Promise<void> {
    if (this.isInitialized) {
      return;
    }
    try {
      await this.producer.connect();
      this.isInitialized = true;
    } catch (error) {
      throw new Error('Failed to connect Kafka producer', { cause: error });
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }
    try {
      await this.producer.disconnect();
      this.isInitialized = false;
    } catch (error) {
      throw new Error('Failed to disconnect Kafka producer', { cause: error });
    }
  }

  protected async publish<T extends Record<string, unknown>>(topic: string, message: T): Promise<void> {
    await this.connect();
    const record: ProducerRecord = {
      topic,
      messages: [{ value: this.serialize(message) }],
    };
    await this.producer.send(record);
  }

  protected async publishBatch<T extends Record<string, unknown>>(topic: KafkaTopicEnum, messages: T[]): Promise<void> {
    if (messages.length === 0) {
      return;
    }
    await this.connect();
    const record: ProducerRecord = {
      topic,
      messages: messages.map((m) => ({ value: this.serialize(m) })),
    };
    await this.producer.send(record);
  }
}
