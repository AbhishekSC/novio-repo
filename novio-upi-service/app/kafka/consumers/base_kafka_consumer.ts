import app from '@adonisjs/core/services/app';
import { type Admin, type Consumer, type EachMessagePayload } from 'kafkajs';
import { type KafkaGroupId } from '#contracts/enums/kafka_topic';
import { kafkaClient, kafkaConfig } from '#config/kafka';
import { Logger } from '@adonisjs/core/logger';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

export abstract class BaseKafkaConsumer {
  private readonly logger = new Logger({ code: MonitoringCode.NOVIO_UPI_KAFKA_CONSUMER, name: 'BaseKafkaConsumer' });

  private isInitialized = false;

  private readonly consumer: Consumer;

  private readonly admin: Admin;

  protected constructor(groupId: KafkaGroupId) {
    this.consumer = kafkaClient.consumer({
      groupId: groupId,
      sessionTimeout: kafkaConfig.connectionTimeout,
      retry: {},
    });
    this.admin = kafkaClient.admin();
  }

  // Override to subscribe to multiple topics
  protected abstract get topics(): string[];

  protected abstract process(topic: string, payload: Record<string, unknown>): Promise<boolean>;

  protected get fromBeginning(): boolean {
    return false;
  }

  private canManageConnection(): boolean {
    return ['web', 'console'].includes(app.getEnvironment());
  }

  public async connect(): Promise<void> {
    if (this.isInitialized || !this.canManageConnection()) {
      return;
    }

    try {
      await this.consumer.connect();
      await this.admin.connect();

      await this.consumer.subscribe({
        topics: this.topics,
        fromBeginning: this.fromBeginning,
      });

      const meta = await this.admin.fetchTopicMetadata({ topics: this.topics });
      const maxPartitions = Math.max(...meta.topics.map((t) => t.partitions.length), 1);

      await this.consumer.run({
        autoCommit: false,
        partitionsConsumedConcurrently: maxPartitions,
        eachMessage: (payload) => this.handleMessage(payload),
      });

      await new Promise<void>((resolve) => {
        const unsubscribe = this.consumer.on(this.consumer.events.GROUP_JOIN, () => {
          unsubscribe();
          resolve();
        });
      });

      this.isInitialized = true;
    } catch (error) {
      throw new Error('Failed to connect Kafka consumer', { cause: error });
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.isInitialized || !this.canManageConnection()) {
      return;
    }
    try {
      await this.consumer.disconnect();
      this.isInitialized = false;
    } catch (error) {
      throw new Error('Failed to disconnect Kafka consumer', { cause: error });
    }
  }

  private async handleMessage({ topic, partition, message }: EachMessagePayload): Promise<void> {
    const raw = message.value?.toString();
    const nextOffset = (Number(message.offset) + 1).toString();
    if (!raw) {
      await this.consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
      return;
    }

    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const processed = await this.process(topic, parsed);
      if (processed) {
        await this.consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
      }
    } catch (error) {
      this.logger.error(`Failed to process message on ${topic}:`, {
        error,
        status: 'error',
        topic,
        partition,
        offset: message.offset,
        raw,
      });
    }
  }
}
