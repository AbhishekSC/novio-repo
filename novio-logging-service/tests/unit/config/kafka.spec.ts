/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from '@japa/runner';
import { kafkaClient, kafkaConfig } from '#config/kafka';
import emitter from '@adonisjs/core/services/emitter';
import { KafkaErrorCodeEnum } from '#contracts/enums/kafka';

test.group('kafkaConfig', () => {
  test('should have correct connection and retry settings', ({ assert }) => {
    assert.equal(kafkaConfig.connectionTimeout, 300000);
    assert.equal(kafkaConfig.requestTimeout, 30_000);
    assert.equal(kafkaConfig.retry.retries, 8);
    assert.equal(kafkaConfig.retry.initialRetryTime, 300);
    assert.equal(kafkaConfig.retry.maxRetryTime, 30_000);
  });

  test('should have non-empty brokers list derived from KAFKA_BROKER_LIST env', ({ assert }) => {
    assert.isArray(kafkaConfig.brokers);
    assert.isAbove(kafkaConfig.brokers.length, 0);
  });

  test('should have correct consumer settings', ({ assert }) => {
    assert.equal(kafkaConfig.consumer.sessionTimeout, 1000 * 60 * 5);
    assert.equal(kafkaConfig.consumer.maxBytesPerPartition, 1024 * 1024);
    assert.equal(kafkaConfig.consumer.maxWaitTimeInMs, 500);
  });
});

test.group('getErrorCode (via kafkaClient.logger)', (group) => {
  const originalEmit = emitter.emit;

  group.teardown(() => {
    emitter.emit = originalEmit;
  });

  test('should set code to null on log entry with unknown error (negative case)', ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    emitter.emit = ((event: string, payload: Record<string, unknown>) => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    kafkaClient.logger().error('test error', { error: 'Some completely unknown error message' });

    const logEvent = emitted.find((e) => e.event === 'log-object');
    assert.exists(logEvent);
    assert.isNull((logEvent!.payload.error as Record<string, unknown>)?.code);
  });

  test('should set GROUP_COORDINATOR_NOT_AVAILABLE code when matching error is logged', ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    emitter.emit = ((event: string, payload: Record<string, unknown>) => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    kafkaClient.logger().error('coordinator error', { error: KafkaErrorCodeEnum.GROUP_COORDINATOR_NOT_AVAILABLE });

    const logEvent = emitted.find((e) => e.event === 'log-object');
    assert.exists(logEvent);
    assert.equal((logEvent!.payload.error as Record<string, unknown>)?.code, 'GROUP_COORDINATOR_NOT_AVAILABLE');
  });

  test('should set ILLEGAL_GENERATION code when matching error is logged', ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    emitter.emit = ((event: string, payload: Record<string, unknown>) => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    kafkaClient.logger().warn('generation error', { error: KafkaErrorCodeEnum.ILLEGAL_GENERATION });

    const logEvent = emitted.find((e) => e.event === 'log-object');
    assert.exists(logEvent);
    assert.equal((logEvent!.payload.error as Record<string, unknown>)?.code, 'ILLEGAL_GENERATION');
  });

  test('should set REBALANCE_IN_PROGRESS code when matching error is logged', ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    emitter.emit = ((event: string, payload: Record<string, unknown>) => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    kafkaClient.logger().warn('rebalance error', { error: KafkaErrorCodeEnum.REBALANCE_IN_PROGRESS });

    const logEvent = emitted.find((e) => e.event === 'log-object');
    assert.exists(logEvent);
    assert.equal((logEvent!.payload.error as Record<string, unknown>)?.code, 'REBALANCE_IN_PROGRESS');
  });

  test('should fall back to console.error when emitter.emit throws', ({ assert }) => {
    const consoleLogs: unknown[] = [];
    const originalConsoleError = console.error;

    console.error = (...args: unknown[]) => {
      consoleLogs.push(args);
    };

    emitter.emit = (() => {
      throw new Error('emitter failed');
    }) as typeof emitter.emit;

    // Should not throw — the handler catches internal errors
    let threw = false;
    try {
      kafkaClient.logger().info('trigger log handler error');
    } catch {
      threw = true;
    }

    console.error = originalConsoleError;

    assert.isFalse(threw);
    assert.isAbove(consoleLogs.length, 0);
  });
});
