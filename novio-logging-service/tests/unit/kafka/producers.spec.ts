import { test } from '@japa/runner';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import applicationLogProducer from '#producers/application_log_producer';
import dlqProducer from '#producers/dlq_producer';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { KafkaMessageFailureReasonEnum } from '#contracts/enums/kafka';
import type { Kafka, Producer, ProducerRecord, RecordMetadata } from 'kafkajs';
import type { DlqMessage, KafkaApplicationLogPayload } from '#types/core';

interface MockProducer {
  connected: boolean;
  sentRecords: ProducerRecord[];
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  send: (record: ProducerRecord) => Promise<RecordMetadata[]>;
}

const createMockKafka = (): {
  kafka: Kafka;
  mockProducer: MockProducer;
} => {
  const mockProducer: MockProducer = {
    connected: false,
    sentRecords: [],
    connect: async (): Promise<void> => {
      mockProducer.connected = true;
    },
    disconnect: async (): Promise<void> => {
      mockProducer.connected = false;
    },
    send: async (record: ProducerRecord): Promise<RecordMetadata[]> => {
      mockProducer.sentRecords.push(record);
      return [];
    },
  };

  const kafka = {
    producer: (): Producer => mockProducer as unknown as Producer,
  } as unknown as Kafka;

  return { kafka, mockProducer };
};

class ConcreteTestProducer extends BaseKafkaProducer {
  public constructor(kafka: Kafka) {
    super(kafka);
  }

  protected get topics(): KafkaTopicEnum[] {
    return [KafkaTopicEnum.NovioLogging];
  }

  public async testPublish<T extends Record<string, unknown>>(topic: string, message: T): Promise<void> {
    await this.publish(topic, message);
  }

  public async testPublishBatch<T extends Record<string, unknown>>(
    topic: KafkaTopicEnum,
    messages: T[],
  ): Promise<void> {
    await this.publishBatch(topic, messages);
  }
}

test.group('BaseKafkaProducer', () => {
  test('connect() should connect producer and set isInitialized', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    const producer = new ConcreteTestProducer(kafka);

    await producer.connect();
    assert.isTrue(mockProducer.connected);

    // Subsequent connect calls should be no-ops
    let connectCalls = 0;
    mockProducer.connect = async (): Promise<void> => {
      connectCalls++;
    };
    await producer.connect();
    assert.equal(connectCalls, 0);
  });

  test('connect() should throw Error if kafka producer connection fails', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    mockProducer.connect = async (): Promise<void> => {
      throw new Error('Connection refused to Kafka broker');
    };

    const producer = new ConcreteTestProducer(kafka);
    let thrownError: Error | undefined;

    try {
      await producer.connect();
    } catch (error: unknown) {
      if (error instanceof Error) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.equal(thrownError?.message, 'Failed to connect Kafka producer');
  });

  test('disconnect() should disconnect producer when initialized', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    const producer = new ConcreteTestProducer(kafka);

    // Disconnect when not initialized should be a no-op
    await producer.disconnect();
    assert.isFalse(mockProducer.connected);

    await producer.connect();
    assert.isTrue(mockProducer.connected);

    await producer.disconnect();
    assert.isFalse(mockProducer.connected);

    // Second disconnect should be no-op
    let disconnectCalls = 0;
    mockProducer.disconnect = async (): Promise<void> => {
      disconnectCalls++;
    };
    await producer.disconnect();
    assert.equal(disconnectCalls, 0);
  });

  test('disconnect() should throw Error if kafka producer disconnect fails', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    const producer = new ConcreteTestProducer(kafka);

    await producer.connect();

    mockProducer.disconnect = async (): Promise<void> => {
      throw new Error('Disconnect failed');
    };

    let thrownError: Error | undefined;
    try {
      await producer.disconnect();
    } catch (error: unknown) {
      if (error instanceof Error) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.equal(thrownError?.message, 'Failed to disconnect Kafka producer');
  });

  test('publish() should automatically connect and send single serialized message', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    const producer = new ConcreteTestProducer(kafka);

    const payload = { eventId: 'evt-100', service: 'test-service' };
    await producer.testPublish(KafkaTopicEnum.NovioLogging, payload);

    assert.isTrue(mockProducer.connected);
    assert.equal(mockProducer.sentRecords.length, 1);
    assert.equal(mockProducer.sentRecords[0].topic, KafkaTopicEnum.NovioLogging);
    assert.equal(mockProducer.sentRecords[0].messages.length, 1);
    assert.equal(mockProducer.sentRecords[0].messages[0].value, JSON.stringify(payload));
  });

  test('publishBatch() should send multiple serialized messages', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    const producer = new ConcreteTestProducer(kafka);

    const messages = [
      { id: 1, action: 'CREATE' },
      { id: 2, action: 'UPDATE' },
    ];
    await producer.testPublishBatch(KafkaTopicEnum.NovioLogging, messages);

    assert.equal(mockProducer.sentRecords.length, 1);
    assert.equal(mockProducer.sentRecords[0].topic, KafkaTopicEnum.NovioLogging);
    assert.equal(mockProducer.sentRecords[0].messages.length, 2);
    assert.equal(mockProducer.sentRecords[0].messages[0].value, JSON.stringify(messages[0]));
    assert.equal(mockProducer.sentRecords[0].messages[1].value, JSON.stringify(messages[1]));
  });

  test('publishBatch() should return early if message array is empty', async ({ assert }) => {
    const { kafka, mockProducer } = createMockKafka();
    const producer = new ConcreteTestProducer(kafka);

    await producer.testPublishBatch(KafkaTopicEnum.NovioLogging, []);
    assert.equal(mockProducer.sentRecords.length, 0);
  });
});

test.group('ApplicationLogProducer', () => {
  test('topics getter should return NovioLogging topic', ({ assert }) => {
    const topics = (
      applicationLogProducer as unknown as {
        topics: KafkaTopicEnum[];
      }
    ).topics;
    assert.deepEqual(topics, [KafkaTopicEnum.NovioLogging]);
  });

  test('publishLog() should publish payload to NovioLogging topic', async ({ assert }) => {
    const originalPublish = (
      applicationLogProducer as unknown as {
        publish: (topic: string, message: Record<string, unknown>) => Promise<void>;
      }
    ).publish;

    let publishedTopic: string | undefined;
    let publishedMessage: Record<string, unknown> | undefined;
    (
      applicationLogProducer as unknown as {
        publish: (topic: string, message: Record<string, unknown>) => Promise<void>;
      }
    ).publish = async (topic: string, message: Record<string, unknown>): Promise<void> => {
      publishedTopic = topic;
      publishedMessage = message;
    };

    const payload: KafkaApplicationLogPayload = {
      eventId: 'app-evt-123',
      producedAt: '2026-08-11T12:00:00.000Z',
      service: ServiceEnum.ApplicationService,
      platform: 'web',
      level: 'INFO',
      identifier: 'user-001',
      status: 'success',
    };

    await applicationLogProducer.publishLog(payload);

    assert.equal(publishedTopic, KafkaTopicEnum.NovioLogging);
    assert.deepEqual(publishedMessage, payload as unknown as Record<string, unknown>);
    (
      applicationLogProducer as unknown as {
        publish: (topic: string, message: Record<string, unknown>) => Promise<void>;
      }
    ).publish = originalPublish;
  });
});

test.group('DlqProducer', () => {
  test('topics getter should return NovioLoggingDlq topic', ({ assert }) => {
    const topics = (
      dlqProducer as unknown as {
        topics: KafkaTopicEnum[];
      }
    ).topics;
    assert.deepEqual(topics, [KafkaTopicEnum.NovioLoggingDlq]);
  });

  test('sendToDlq() should publish a single message to NovioLoggingDlq topic', async ({ assert }) => {
    const originalPublishBatch = (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch;

    let publishedTopic: KafkaTopicEnum | undefined;
    let publishedBatch: Record<string, unknown>[] | undefined;
    (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch = async (topic: KafkaTopicEnum, messages: Record<string, unknown>[]): Promise<void> => {
      publishedTopic = topic;
      publishedBatch = messages;
    };

    const dlqMessage: DlqMessage = {
      originalTopic: KafkaTopicEnum.NovioLogging,
      reason: KafkaMessageFailureReasonEnum.CLICKHOUSE_INSERT_FAILED,
      payload: { service: 'unknown' },
      failedAt: '2026-08-11T12:00:00.000Z',
      attempts: 1,
    };

    await dlqProducer.sendToDlq(dlqMessage);

    assert.equal(publishedTopic, KafkaTopicEnum.NovioLoggingDlq);
    assert.equal(publishedBatch?.length, 1);
    assert.deepEqual(publishedBatch?.[0], dlqMessage as unknown as Record<string, unknown>);
    (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch = originalPublishBatch;
  });

  test('sendToDlq() should publish an array of messages to NovioLoggingDlq topic', async ({ assert }) => {
    const originalPublishBatch = (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch;

    let publishedTopic: KafkaTopicEnum | undefined;
    let publishedBatch: Record<string, unknown>[] | undefined;
    (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch = async (topic: KafkaTopicEnum, messages: Record<string, unknown>[]): Promise<void> => {
      publishedTopic = topic;
      publishedBatch = messages;
    };

    const messages: DlqMessage[] = [
      {
        originalTopic: KafkaTopicEnum.NovioLogging,
        reason: KafkaMessageFailureReasonEnum.CLICKHOUSE_INSERT_FAILED,
        payload: { invalid: true },
        failedAt: '2026-08-11T12:00:00.000Z',
      },
      {
        originalTopic: KafkaTopicEnum.NovioLogging,
        reason: KafkaMessageFailureReasonEnum.CLICKHOUSE_INSERT_FAILED,
        payload: { db: false },
        failedAt: '2026-08-11T12:01:00.000Z',
      },
    ];

    await dlqProducer.sendToDlq(messages);

    assert.equal(publishedTopic, KafkaTopicEnum.NovioLoggingDlq);
    assert.equal(publishedBatch?.length, 2);
    (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch = originalPublishBatch;
  });

  test('sendToDlq() should return early when given an empty array', async ({ assert }) => {
    let publishBatchCalled = false;
    const originalPublishBatch = (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch;

    (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch = async (): Promise<void> => {
      publishBatchCalled = true;
    };

    await dlqProducer.sendToDlq([]);
    assert.isFalse(publishBatchCalled);
    (
      dlqProducer as unknown as {
        publishBatch: (topic: KafkaTopicEnum, messages: Record<string, unknown>[]) => Promise<void>;
      }
    ).publishBatch = originalPublishBatch;
  });
});
