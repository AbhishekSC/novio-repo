import app from '@adonisjs/core/services/app';
import { type Admin, type Consumer, type EachMessagePayload } from 'kafkajs';
import { type KafkaGroupId } from '#contracts/enums/kafka_topic';
import { kafkaClient, kafkaConfig } from '#config/kafka';
import { Logger } from '@adonisjs/core/logger';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

export abstract class BaseKafkaConsumer {
  private readonly logger = new Logger({
    level: 'info',
    enabled: true,
    base: {
      code: MonitoringCode.NOVIO_NOTIFICATION_CONSUMER,
    },
  });

  private isInitialized = false;

  private readonly consumer: Consumer;

  private readonly admin: Admin;

  protected constructor(groupId: KafkaGroupId) {
    this.consumer = kafkaClient.consumer({
      groupId,
      sessionTimeout: kafkaConfig.consumer.sessionTimeout ?? 30000,
      heartbeatInterval: 3000,
      retry: {},
    });

    this.admin = kafkaClient.admin();
  }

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

      const groupJoinPromise = new Promise<void>((resolve) => {
        const unsubscribe = this.consumer.on(this.consumer.events.GROUP_JOIN, () => {
          unsubscribe();
          resolve();
        });
      });

      await this.consumer.run({
        autoCommit: false,
        partitionsConsumedConcurrently: maxPartitions,
        eachMessage: (payload) => this.handleMessage(payload),
      });

      /**
       * Wait until the consumer successfully joins the Kafka group.
       */
      await groupJoinPromise;

      this.isInitialized = true;

      this.logger.info(
        {
          topics: this.topics,
          fromBeginning: this.fromBeginning,
          partitionsConsumedConcurrently: maxPartitions,
        },
        'Kafka consumer connected successfully',
      );
    } catch (error) {
      this.logger.error(
        {
          error,
          topics: this.topics,
        },
        'Failed to connect Kafka consumer',
      );
      throw new Error('Failed to connect Kafka consumer', {
        cause: error,
      });
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.isInitialized || !this.canManageConnection()) {
      return;
    }

    try {
      await this.consumer.disconnect();
      await this.admin.disconnect();

      this.isInitialized = false;

      this.logger.info(
        {
          topics: this.topics,
        },
        'Kafka consumer disconnected successfully',
      );
    } catch (error) {
      this.logger.error(
        {
          error,
          topics: this.topics,
        },
        'Failed to disconnect Kafka consumer',
      );

      throw new Error('Failed to disconnect Kafka consumer', {
        cause: error,
      });
    }
  }

  private async handleMessage({ topic, partition, message }: EachMessagePayload): Promise<void> {
    const raw = message.value?.toString();

    const nextOffset = (Number(message.offset) + 1).toString();
    if (!raw) {
      await this.commitOffset(topic, partition, nextOffset);

      this.logger.warn(
        {
          topic,
          partition,
          offset: message.offset,
        },
        'Received empty Kafka message',
      );

      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch (error) {
      this.logger.error(
        {
          error,
          topic,
          partition,
          offset: message.offset,
          raw,
        },
        'Invalid JSON received from Kafka',
      );
      await this.commitOffset(topic, partition, nextOffset);

      return;
    }

    try {
      const processed = await this.process(topic, parsed);

      if (processed) {
        await this.commitOffset(topic, partition, nextOffset);

        this.logger.debug(
          {
            topic,
            partition,
            offset: message.offset,
          },
          'Kafka message processed successfully',
        );

        return;
      }
      this.logger.warn(
        {
          topic,
          partition,
          offset: message.offset,
        },
        'Kafka message processing returned false',
      );
    } catch (error) {
      this.logger.error(
        {
          error,
          status: 'error',
          topic,
          partition,
          offset: message.offset,
          raw,
        },
        `Failed to process message on ${topic}`,
      );
    }
  }

  private async commitOffset(topic: string, partition: number, offset: string): Promise<void> {
    await this.consumer.commitOffsets([
      {
        topic,
        partition,
        offset,
      },
    ]);
  }
}
