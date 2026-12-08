import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import { BaseKafkaConsumer } from '#consumers/base_kafka_consumer';
import { CoreGroupConsumer } from '#consumers/core_group_consumer';
import LoggingProducer from '#producers/novio_logging_producer';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import NovioUpiRewardProducer, { type NovioUpiRewardParamsType } from '#producers/novio_upi_reward_producer';
import NovioUpiVpaOrStatusProducer, {
  type NovioUpiVpaOrStatusParamsType,
} from '#producers/novio_upi_vpa_or_status_producer';
import UpiWebhookProducer from '#producers/upi_webhook_producer';
import { KafkaGroupId, KafkaTopic, NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { RewardsTransactionPurposeEnum, UserTransactionType, UpiStatusEnum } from '#contracts/enums/upi';
import { LoggingIdentifierEnum, LoggingLogTypeEnum } from '#contracts/enums/core';

class TestProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return ['test-topic'];
  }

  public publishOne(message: Record<string, unknown>): Promise<void> {
    return this.publish('test-topic', message);
  }

  public publishMany(messages: Array<Record<string, unknown>>): Promise<void> {
    return this.publishBatch('test-topic', messages);
  }
}

class TestConsumer extends BaseKafkaConsumer {
  public processed: Array<{ topic: string; payload: Record<string, unknown> }> = [];

  public processResult = true;

  constructor() {
    super(KafkaGroupId.NOVIO_UPI_GROUP);
  }

  protected get topics(): string[] {
    return ['test-topic'];
  }

  protected async process(topic: string, payload: Record<string, unknown>): Promise<boolean> {
    this.processed.push({ topic, payload });
    return this.processResult;
  }
}

test.group('BaseKafkaProducer', () => {
  test('connects once, publishes serialized messages, skips empty batches, and disconnects', async () => {
    const producer = new TestProducer();
    const calls: string[] = [];
    const sentRecords: Array<Record<string, unknown>> = [];

    (producer as unknown as { producer: Record<string, unknown> }).producer = {
      connect: async (): Promise<void> => {
        calls.push('connect');
      },
      disconnect: async (): Promise<void> => {
        calls.push('disconnect');
      },
      send: async (record: Record<string, unknown>): Promise<void> => {
        sentRecords.push(record);
      },
    };

    await producer.connect();
    await producer.connect();
    await producer.publishOne({ id: 1 });
    await producer.publishMany([]);
    await producer.publishMany([{ id: 2 }, { id: 3 }]);
    await producer.disconnect();
    await producer.disconnect();

    assert.deepEqual(calls, ['connect', 'disconnect']);
    assert.equal(sentRecords.length, 2);
    assert.deepEqual(sentRecords[0], {
      topic: 'test-topic',
      messages: [{ value: JSON.stringify({ id: 1 }) }],
    });
    assert.deepEqual(sentRecords[1], {
      topic: 'test-topic',
      messages: [{ value: JSON.stringify({ id: 2 }) }, { value: JSON.stringify({ id: 3 }) }],
    });
  });

  test('wraps producer connect and disconnect errors', async () => {
    const producer = new TestProducer();
    (producer as unknown as { producer: Record<string, unknown>; isInitialized: boolean }).producer = {
      connect: async (): Promise<void> => {
        throw new Error('broker down');
      },
      disconnect: async (): Promise<void> => {
        throw new Error('disconnect failed');
      },
    };

    await assert.rejects(() => producer.connect(), /Failed to connect Kafka producer/);

    (producer as unknown as { isInitialized: boolean }).isInitialized = true;
    await assert.rejects(() => producer.disconnect(), /Failed to disconnect Kafka producer/);
  });
});

test.group('Kafka producers', (group) => {
  const concreteProducers = [
    {
      producer: LoggingProducer,
      options: {
        eventId: 'event-id',
        createdAt: Date.now().toString(),
        logType: LoggingLogTypeEnum.DEBUGGING,
        novioCode: 'NOVIO001',
        identifier: LoggingIdentifierEnum.UPI_QUEUE_PROCESSING,
        status: 'success',
        errorMessage: '',
        responseTime: 100,
        request: {},
        response: {},
      },
      topic: KafkaTopic.NOVIO_LOGGING_TOPIC,
    },
    {
      producer: NovioNotificationProducer,
      options: {
        eventId: 'event-id',
        idempotencyKey: 'idem-id',
        novioCode: 'NOVIO001',
        channel: NotificationChannelEnum.FIREBASE,
        notificationCode: 'NOTIFICATION',
        timestamp: Date.now(),
        version: 1,
        payload: {},
      },
      topic: KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC,
    },
    {
      producer: NovioUpiRewardProducer,
      options: {
        novioCode: 'NOVIO001',
        txnId: 'txn-id',
        novioCoins: 10,
        userType: UserTransactionType.P2P,
        transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2P_EARNED,
        coinsLimit: 100,
      } satisfies NovioUpiRewardParamsType,
      topic: KafkaTopic.UPI.NOVIO_UPI_REWARDS,
    },
    {
      producer: NovioUpiVpaOrStatusProducer,
      options: {
        novioCode: 'NOVIO001',
        upiStatus: UpiStatusEnum.ENABLED,
      } satisfies NovioUpiVpaOrStatusParamsType,
      topic: KafkaTopic.UPI.NOVIO_UPI_VPA_OR_STATUS,
    },
    {
      producer: UpiWebhookProducer,
      options: { id: 'webhook-log-id' },
      topic: KafkaTopic.UPI.NOVIO_UPI_WEBHOOK_LOGS,
    },
  ];

  const originals = concreteProducers.map(({ producer }) => ({
    producer,
    publish: (producer as unknown as { publish: unknown }).publish,
  }));
  const originalLogMetric = MonitoringService.logMetric;

  group.each.setup(() => {
    return (): void => {
      for (const { producer, publish } of originals) {
        (producer as unknown as { publish: unknown }).publish = publish;
      }
      MonitoringService.logMetric = originalLogMetric;
    };
  });

  test('producer errors are logged and webhook producer rethrows publish failures', async () => {
    const metrics: MetricType[] = [];
    MonitoringService.logMetric = async (metric: MetricType): Promise<void> => {
      metrics.push(metric);
    };

    for (const values of concreteProducers.filter((value) => value.producer !== LoggingProducer)) {
      (values.producer as unknown as { publish: () => Promise<void> }).publish = async (): Promise<void> => {
        throw new Error('publish failed');
      };
    }

    await NovioNotificationProducer.send(concreteProducers[1].options as never);
    await NovioUpiRewardProducer.send(concreteProducers[2].options as never);
    await NovioUpiVpaOrStatusProducer.send(concreteProducers[3].options as never);
    await assert.rejects(() => UpiWebhookProducer.send({ id: 'webhook-log-id' }), /publish failed/);

    assert.equal(metrics.length, 3);
  });
});

test.group('Kafka consumers', () => {
  test('handleMessage commits empty and successfully processed messages', async () => {
    const consumer = new TestConsumer();
    const commits: Array<Record<string, unknown>> = [];
    (consumer as unknown as { consumer: Record<string, unknown> }).consumer = {
      commitOffsets: async (offsets: Array<Record<string, unknown>>): Promise<void> => {
        commits.push(...offsets);
      },
    };

    await (consumer as unknown as { handleMessage: (payload: Record<string, unknown>) => Promise<void> }).handleMessage(
      {
        topic: 'test-topic',
        partition: 0,
        message: { offset: '10', value: undefined },
      },
    );

    await (consumer as unknown as { handleMessage: (payload: Record<string, unknown>) => Promise<void> }).handleMessage(
      {
        topic: 'test-topic',
        partition: 1,
        message: { offset: '11', value: Buffer.from(JSON.stringify({ id: 1 })) },
      },
    );

    assert.deepEqual(commits, [
      { topic: 'test-topic', partition: 0, offset: '11' },
      { topic: 'test-topic', partition: 1, offset: '12' },
    ]);
    assert.deepEqual(consumer.processed, [{ topic: 'test-topic', payload: { id: 1 } }]);
  });

  test('handleMessage does not commit when processing returns false or JSON parsing fails', async () => {
    const consumer = new TestConsumer();
    const commits: Array<Record<string, unknown>> = [];
    consumer.processResult = false;
    (consumer as unknown as { consumer: Record<string, unknown> }).consumer = {
      commitOffsets: async (offsets: Array<Record<string, unknown>>): Promise<void> => {
        commits.push(...offsets);
      },
    };

    await (consumer as unknown as { handleMessage: (payload: Record<string, unknown>) => Promise<void> }).handleMessage(
      {
        topic: 'test-topic',
        partition: 0,
        message: { offset: '1', value: Buffer.from(JSON.stringify({ id: 2 })) },
      },
    );
    await (consumer as unknown as { handleMessage: (payload: Record<string, unknown>) => Promise<void> }).handleMessage(
      {
        topic: 'test-topic',
        partition: 0,
        message: { offset: '2', value: Buffer.from('{bad-json') },
      },
    );

    assert.equal(commits.length, 0);
  });

  test('connect subscribes, runs with metadata partition count, and disconnects', async () => {
    const consumer = new TestConsumer();
    const calls: string[] = [];

    (consumer as unknown as { canManageConnection: () => boolean }).canManageConnection = (): boolean => true;
    (consumer as unknown as { consumer: Record<string, unknown>; admin: Record<string, unknown> }).consumer = {
      events: { GROUP_JOIN: 'GROUP_JOIN' },
      connect: async (): Promise<void> => {
        calls.push('consumer-connect');
      },
      subscribe: async (options: Record<string, unknown>): Promise<void> => {
        calls.push(`subscribe:${(options.topics as string[]).join(',')}:${options.fromBeginning}`);
      },
      run: async (options: Record<string, unknown>): Promise<void> => {
        calls.push(`run:${options.partitionsConsumedConcurrently}`);
      },
      on: (_event: string, callback: () => void) => {
        queueMicrotask(callback);
        return (): void => {
          calls.push('unsubscribe');
        };
      },
      disconnect: async (): Promise<void> => {
        calls.push('consumer-disconnect');
      },
    };
    (consumer as unknown as { admin: Record<string, unknown> }).admin = {
      connect: async (): Promise<void> => {
        calls.push('admin-connect');
      },
      fetchTopicMetadata: async (): Promise<{
        topics: {
          partitions: number[];
        }[];
      }> => ({ topics: [{ partitions: [1, 2, 3] }] }),
    };

    await consumer.connect();
    await consumer.connect();
    await consumer.disconnect();

    assert.deepEqual(calls, [
      'consumer-connect',
      'admin-connect',
      'subscribe:test-topic:false',
      'run:3',
      'unsubscribe',
      'consumer-disconnect',
    ]);
  });

  test('CoreGroupConsumer dispatches to registered handler and accepts missing handlers', async () => {
    const handlerCalls: Record<string, unknown>[] = [];
    const consumer = new CoreGroupConsumer([
      {
        topic: 'registered-topic',
        process: async (payload): Promise<boolean> => {
          handlerCalls.push(payload);
          return false;
        },
      },
    ]);

    assert.deepEqual((consumer as unknown as { topics: string[] }).topics, ['registered-topic']);
    assert.equal((consumer as unknown as { fromBeginning: boolean }).fromBeginning, true);
    assert.equal(
      await (
        consumer as unknown as {
          process: (topic: string, payload: Record<string, unknown>) => Promise<boolean>;
        }
      ).process('registered-topic', { id: 1 }),
      false,
    );
    assert.equal(
      await (
        consumer as unknown as {
          process: (topic: string, payload: Record<string, unknown>) => Promise<boolean>;
        }
      ).process('missing-topic', { id: 2 }),
      true,
    );
    assert.deepEqual(handlerCalls, [{ id: 1 }]);
  });
});
