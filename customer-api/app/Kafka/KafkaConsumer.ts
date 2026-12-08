import { Consumer, Admin, EachMessagePayload } from 'kafkajs';
import Application from '@ioc:Adonis/Core/Application';
import { KafkaClient } from './KafkaClient';
import { KafkaGroupId } from './contract/enum';

export abstract class BaseKafkaConsumer {
  private isInitialized = false;

  private readonly sessionTimeOut = 1000 * 60 * 5;

  private readonly consumer: Consumer;

  private readonly admin: Admin;

  protected constructor(groupId: KafkaGroupId) {
    this.consumer = KafkaClient.consumer({
      groupId: groupId,
      sessionTimeout: this.sessionTimeOut,
    });
    this.admin = KafkaClient.admin();
  }

  // Override to subscribe to multiple topics
  protected abstract get topics(): string[];

  protected abstract process(topic: string, payload: Record<string, unknown>): Promise<boolean>;

  protected get fromBeginning(): boolean {
    return false;
  }

  public async connect(): Promise<void> {
    if (Application.environment !== 'web') {
      return;
    }
    await this.consumer.connect();
    await this.admin.connect();

    await this.consumer.subscribe({
      topics: this.topics,
      fromBeginning: this.fromBeginning,
    });

    const meta = await this.admin.fetchTopicMetadata({ topics: this.topics });
    const maxPartitions = Math.max(...meta.topics.map((topic) => topic.partitions.length), 1);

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
  }

  public async disconnect(): Promise<void> {
    if (!this.isInitialized || Application.environment !== 'web') {
      return;
    }

    await this.consumer.disconnect();
    await this.admin.disconnect();
    this.isInitialized = false;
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
      console.error(`Kafka consumer error [topic=${topic}, partition=${partition}, offset=${message.offset}]:`, error);
    }
  }
}
