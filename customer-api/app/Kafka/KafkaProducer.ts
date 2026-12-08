import { type Producer, type ProducerRecord } from 'kafkajs';
import { KafkaClient } from './KafkaClient';

export abstract class BaseKafkaProducer {
  private isInitialized = false;

  private readonly producer: Producer;

  constructor() {
    this.producer = KafkaClient.producer();
  }

  protected abstract get topics(): string[];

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
      throw new Error(`Failed to connect Kafka producer: ${error instanceof Error ? error.message : String(error)}`);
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
      throw new Error(`Failed to disconnect Kafka producer: ${error instanceof Error ? error.message : String(error)}`);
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
}
