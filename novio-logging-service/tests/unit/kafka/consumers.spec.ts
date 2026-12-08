import { test } from '@japa/runner';
import app from '@adonisjs/core/services/app';
import { BaseKafkaConsumer } from '#consumers/base_kafka_consumer';
import { CoreGroupConsumer } from '#consumers/core_group_consumer';
import { kafkaClient } from '#config/kafka';
import type { Admin, Consumer, EachMessagePayload, KafkaMessage, ITopicMetadata } from 'kafkajs';
import type { KafkaTopicHandler, NovioLoggingPayload } from '#types/core';
import type { AppEnvironments } from '@adonisjs/core/types/app';

interface MockKafkaConsumer {
  connected: boolean;
  subscribedTopics: string[];
  fromBeginningSetting?: boolean;
  runConfig?: {
    autoCommit: boolean;
    partitionsConsumedConcurrently: number;
    eachMessage: (payload: EachMessagePayload) => Promise<void>;
  };
  committedOffsets: Array<{ topic: string; partition: number; offset: string }>;
  events: {
    GROUP_JOIN: string;
  };
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  subscribe: (params: { topics: string[]; fromBeginning?: boolean }) => Promise<void>;
  run: (config: {
    autoCommit: boolean;
    partitionsConsumedConcurrently: number;
    eachMessage: (payload: EachMessagePayload) => Promise<void>;
  }) => Promise<void>;
  on: (eventName: string, listener: () => void) => () => void;
  commitOffsets: (offsets: Array<{ topic: string; partition: number; offset: string }>) => Promise<void>;
}

interface MockKafkaAdmin {
  connected: boolean;
  fetchedTopics: string[];
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  fetchTopicMetadata: (params?: { topics?: string[] }) => Promise<{ topics: ITopicMetadata[] }>;
}

const createMockKafkaComponents = (): {
  mockConsumer: MockKafkaConsumer;
  mockAdmin: MockKafkaAdmin;
} => {
  const mockConsumer: MockKafkaConsumer = {
    connected: false,
    subscribedTopics: [],
    committedOffsets: [],
    events: {
      GROUP_JOIN: 'consumer.group_join',
    },
    connect: async (): Promise<void> => {
      mockConsumer.connected = true;
    },
    disconnect: async (): Promise<void> => {
      mockConsumer.connected = false;
    },
    subscribe: async (params: { topics: string[]; fromBeginning?: boolean }): Promise<void> => {
      mockConsumer.subscribedTopics.push(...params.topics);
      mockConsumer.fromBeginningSetting = params.fromBeginning;
    },
    run: async (config: {
      autoCommit: boolean;
      partitionsConsumedConcurrently: number;
      eachMessage: (payload: EachMessagePayload) => Promise<void>;
    }): Promise<void> => {
      mockConsumer.runConfig = config;
    },
    on: (eventName: string, listener: () => void): (() => void) => {
      if (eventName === 'consumer.group_join') {
        setTimeout(listener, 0);
      }
      return (): void => {};
    },
    commitOffsets: async (offsets: Array<{ topic: string; partition: number; offset: string }>): Promise<void> => {
      mockConsumer.committedOffsets.push(...offsets);
    },
  };

  const mockAdmin: MockKafkaAdmin = {
    connected: false,
    fetchedTopics: [],
    connect: async (): Promise<void> => {
      mockAdmin.connected = true;
    },
    disconnect: async (): Promise<void> => {
      mockAdmin.connected = false;
    },
    fetchTopicMetadata: async (params?: { topics?: string[] }): Promise<{ topics: ITopicMetadata[] }> => {
      const topicsList = params?.topics ?? [];
      mockAdmin.fetchedTopics.push(...topicsList);
      return {
        topics: topicsList.map((t) => ({
          name: t,
          partitions: [
            { partitionId: 0, leader: 1, replicas: [1], isr: [1], partitionErrorCode: 0 },
            { partitionId: 1, leader: 1, replicas: [1], isr: [1], partitionErrorCode: 0 },
          ],
        })),
      };
    },
  };

  return { mockConsumer, mockAdmin };
};

class TestKafkaConsumer extends BaseKafkaConsumer {
  public processedPayloads: Array<{ topic: string; payload: NovioLoggingPayload }> = [];

  public shouldSucceed = true;

  constructor() {
    super('test-consumer-group');
  }

  protected get topics(): string[] {
    return ['topic-a', 'topic-b'];
  }

  protected async process(topic: string, payload: NovioLoggingPayload): Promise<boolean> {
    this.processedPayloads.push({ topic, payload });
    return this.shouldSucceed;
  }
}

test.group('BaseKafkaConsumer', (group) => {
  const originalConsumerFactory = kafkaClient.consumer;
  const originalAdminFactory = kafkaClient.admin;
  const originalGetEnvironment = app.getEnvironment;

  group.teardown((): void => {
    kafkaClient.consumer = originalConsumerFactory;
    kafkaClient.admin = originalAdminFactory;
    app.getEnvironment = originalGetEnvironment;
  });

  test('connect() should not connect when environment is not web or console (e.g. test)', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'test';

    const consumer = new TestKafkaConsumer();
    await consumer.connect();

    assert.isFalse(mockConsumer.connected);
    assert.isFalse(mockAdmin.connected);
  });

  test('connect() should connect, subscribe, fetch partitions, and run consumer in web environment', async ({
    assert,
  }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    await consumer.connect();

    assert.isTrue(mockConsumer.connected);
    assert.isTrue(mockAdmin.connected);
    assert.deepEqual(mockConsumer.subscribedTopics, ['topic-a', 'topic-b']);
    assert.equal(mockConsumer.runConfig?.partitionsConsumedConcurrently, 2);
    assert.isFalse(mockConsumer.runConfig?.autoCommit);

    // Subsequent connect calls should be no-ops
    let extraConnects = 0;
    mockConsumer.connect = async (): Promise<void> => {
      extraConnects++;
    };
    await consumer.connect();
    assert.equal(extraConnects, 0);
  });

  test('connect() should throw Error when kafka consumer connection fails', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    mockConsumer.connect = async (): Promise<void> => {
      throw new Error('Connection timeout');
    };
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    let thrownError: Error | undefined;

    try {
      await consumer.connect();
    } catch (error: unknown) {
      if (error instanceof Error) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.equal(thrownError?.message, 'Failed to connect Kafka consumer');
  });

  test('disconnect() should disconnect when initialized in console environment', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'console';

    const consumer = new TestKafkaConsumer();

    // Disconnect before init should do nothing
    await consumer.disconnect();
    assert.isFalse(mockConsumer.connected);

    await consumer.connect();
    assert.isTrue(mockConsumer.connected);

    await consumer.disconnect();
    assert.isFalse(mockConsumer.connected);

    // Disconnect again should do nothing
    let extraDisconnects = 0;
    mockConsumer.disconnect = async (): Promise<void> => {
      extraDisconnects++;
    };
    await consumer.disconnect();
    assert.equal(extraDisconnects, 0);
  });

  test('disconnect() should throw Error when kafka disconnect fails', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    await consumer.connect();

    mockConsumer.disconnect = async (): Promise<void> => {
      throw new Error('Disconnect socket failure');
    };

    let thrownError: Error | undefined;
    try {
      await consumer.disconnect();
    } catch (error: unknown) {
      if (error instanceof Error) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.equal(thrownError?.message, 'Failed to disconnect Kafka consumer');
  });

  test('handleMessage should commit offset immediately when message value is null/empty', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    await consumer.connect();

    const emptyPayload: EachMessagePayload = {
      topic: 'topic-a',
      partition: 0,
      message: {
        offset: '10',
        value: null,
        key: null,
        timestamp: '123',
        attributes: 0,
        headers: {},
      } as unknown as KafkaMessage,
      heartbeat: async (): Promise<void> => {},
      pause: (): (() => void) => (): void => {},
    };

    await mockConsumer.runConfig?.eachMessage(emptyPayload);

    assert.equal(mockConsumer.committedOffsets.length, 1);
    assert.deepEqual(mockConsumer.committedOffsets[0], {
      topic: 'topic-a',
      partition: 0,
      offset: '11',
    });
  });

  test('handleMessage should process valid message and commit offset on success', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    await consumer.connect();

    const messageData = {
      service: 'novio-upi-service',
      eventId: 'evt-001',
      identifier: 'upi-123',
    };

    const payload: EachMessagePayload = {
      topic: 'topic-a',
      partition: 1,
      message: {
        offset: '42',
        value: Buffer.from(JSON.stringify(messageData)),
        key: null,
        timestamp: '123',
        attributes: 0,
        headers: {},
      } as unknown as KafkaMessage,
      heartbeat: async (): Promise<void> => {},
      pause: (): (() => void) => (): void => {},
    };

    await mockConsumer.runConfig?.eachMessage(payload);

    assert.equal(consumer.processedPayloads.length, 1);
    assert.equal(mockConsumer.committedOffsets.length, 1);
    assert.deepEqual(mockConsumer.committedOffsets[0], {
      topic: 'topic-a',
      partition: 1,
      offset: '43',
    });
  });

  test('handleMessage should NOT commit offset if process returns false', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    consumer.shouldSucceed = false;
    await consumer.connect();

    const messageData = { service: 'test' };
    const payload: EachMessagePayload = {
      topic: 'topic-b',
      partition: 0,
      message: {
        offset: '50',
        value: Buffer.from(JSON.stringify(messageData)),
        key: null,
        timestamp: '123',
        attributes: 0,
        headers: {},
      } as unknown as KafkaMessage,
      heartbeat: async (): Promise<void> => {},
      pause: (): (() => void) => (): void => {},
    };

    await mockConsumer.runConfig?.eachMessage(payload);

    assert.equal(mockConsumer.committedOffsets.length, 0);
  });

  test('handleMessage should catch malformed JSON and commit offset to skip bad message', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    const consumer = new TestKafkaConsumer();
    await consumer.connect();

    const payload: EachMessagePayload = {
      topic: 'topic-a',
      partition: 0,
      message: {
        offset: '99',
        value: Buffer.from('{ invalid json string ...'),
        key: null,
        timestamp: '123',
        attributes: 0,
        headers: {},
      } as unknown as KafkaMessage,
      heartbeat: async (): Promise<void> => {},
      pause: (): (() => void) => (): void => {},
    };

    await mockConsumer.runConfig?.eachMessage(payload);

    assert.equal(mockConsumer.committedOffsets.length, 1);
    assert.deepEqual(mockConsumer.committedOffsets[0], {
      topic: 'topic-a',
      partition: 0,
      offset: '100',
    });
  });
});

test.group('CoreGroupConsumer', (group) => {
  const originalConsumerFactory = kafkaClient.consumer;
  const originalAdminFactory = kafkaClient.admin;
  const originalGetEnvironment = app.getEnvironment;

  group.teardown((): void => {
    kafkaClient.consumer = originalConsumerFactory;
    kafkaClient.admin = originalAdminFactory;
    app.getEnvironment = originalGetEnvironment;
  });

  test('should register handlers and extract topics', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    const mockHandlerA: KafkaTopicHandler = {
      topic: 'topic-alpha',
      process: async (): Promise<boolean> => true,
    };

    const mockHandlerB: KafkaTopicHandler = {
      topic: 'topic-beta',
      process: async (): Promise<boolean> => true,
    };

    app.getEnvironment = (): AppEnvironments => 'web';

    const coreConsumer = new CoreGroupConsumer([mockHandlerA, mockHandlerB]);
    await coreConsumer.connect();

    assert.deepEqual(mockConsumer.subscribedTopics, ['topic-alpha', 'topic-beta']);
    assert.isTrue(mockConsumer.fromBeginningSetting);
  });

  test('process() should route to matching handler and return its result', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    let handlerACalled = false;
    let receivedPayload: NovioLoggingPayload | undefined;

    const mockHandlerA: KafkaTopicHandler = {
      topic: 'topic-alpha',
      process: async (payload: NovioLoggingPayload): Promise<boolean> => {
        handlerACalled = true;
        receivedPayload = payload;
        return true;
      },
    };

    app.getEnvironment = (): AppEnvironments => 'web';

    const coreConsumer = new CoreGroupConsumer([mockHandlerA]);
    await coreConsumer.connect();

    const samplePayload = { service: 'test-svc', identifier: 'id-1' } as NovioLoggingPayload;

    const payload: EachMessagePayload = {
      topic: 'topic-alpha',
      partition: 0,
      message: {
        offset: '5',
        value: Buffer.from(JSON.stringify(samplePayload)),
        key: null,
        timestamp: '123',
        attributes: 0,
        headers: {},
      } as unknown as KafkaMessage,
      heartbeat: async (): Promise<void> => {},
      pause: (): (() => void) => (): void => {},
    };

    await mockConsumer.runConfig?.eachMessage(payload);

    assert.isTrue(handlerACalled);
    assert.deepEqual(receivedPayload, samplePayload);
    assert.equal(mockConsumer.committedOffsets.length, 1);
  });

  test('process() should return true and warn when no handler is registered for the topic', async ({ assert }) => {
    const { mockConsumer, mockAdmin } = createMockKafkaComponents();
    kafkaClient.consumer = (): Consumer => mockConsumer as unknown as Consumer;
    kafkaClient.admin = (): Admin => mockAdmin as unknown as Admin;

    app.getEnvironment = (): AppEnvironments => 'web';

    // No handlers registered
    const coreConsumer = new CoreGroupConsumer([]);
    await coreConsumer.connect();

    const payload: EachMessagePayload = {
      topic: 'unregistered-topic',
      partition: 0,
      message: {
        offset: '15',
        value: Buffer.from(JSON.stringify({ service: 'test' })),
        key: null,
        timestamp: '123',
        attributes: 0,
        headers: {},
      } as unknown as KafkaMessage,
      heartbeat: async (): Promise<void> => {},
      pause: (): (() => void) => (): void => {},
    };

    await mockConsumer.runConfig?.eachMessage(payload);

    // Returns true when no handler, committing offset to avoid stalling
    assert.equal(mockConsumer.committedOffsets.length, 1);
    assert.deepEqual(mockConsumer.committedOffsets[0], {
      topic: 'unregistered-topic',
      partition: 0,
      offset: '16',
    });
  });
});
