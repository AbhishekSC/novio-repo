import { test } from '@japa/runner';
import os from 'node:os';
import LogListener from '#listeners/log_listener';
import AppLogger from '#libraries/logger/logger';
import { MonitoringCode } from '#contracts/enums/logger';
import type { EventsList } from '@adonisjs/core/types';

test.group('LogListener', (group) => {
  const originalLogObject = AppLogger.logObject;

  group.teardown((): void => {
    AppLogger.logObject = originalLogObject;
  });

  test('handle() should format error with serverIp, context, and call AppLogger.logObject', async ({ assert }) => {
    let capturedObj: Record<string, unknown> | undefined;
    let capturedMessage: string | undefined;
    let capturedLevel: string | undefined;

    AppLogger.logObject = async (obj: Record<string, unknown>, message: string, level?: string): Promise<void> => {
      capturedObj = obj;
      capturedMessage = message;
      capturedLevel = level;
    };

    const listener = new LogListener();
    const eventPayload: EventsList['log-object'] = {
      error: { code: 'E_VALIDATION', detail: 'Invalid parameters' },
      message: 'validation-failure',
      context: 'auth-service',
    };

    await listener.handle(eventPayload);

    assert.equal(capturedMessage, 'validation-failure');
    assert.equal(capturedLevel, 'error');
    assert.exists(capturedObj);
    assert.equal(capturedObj?.code, 'E_VALIDATION');
    assert.equal(capturedObj?.detail, 'Invalid parameters');
    assert.equal(capturedObj?.context, 'auth-service');
    assert.equal(capturedObj?.serverIp, os.hostname());
  });

  test('handle() should apply default values when error or message are undefined', async ({ assert }) => {
    let capturedObj: Record<string, unknown> | undefined;
    let capturedMessage: string | undefined;
    let capturedLevel: string | undefined;

    AppLogger.logObject = async (obj: Record<string, unknown>, message: string, level?: string): Promise<void> => {
      capturedObj = obj;
      capturedMessage = message;
      capturedLevel = level;
    };

    const listener = new LogListener();
    const eventPayload = {
      context: 'cron-job',
    } as unknown as EventsList['log-object'];

    await listener.handle(eventPayload);

    assert.equal(capturedMessage, 'error');
    assert.equal(capturedLevel, 'error');
    assert.exists(capturedObj);
    assert.equal(capturedObj?.context, 'cron-job');
    assert.equal(capturedObj?.serverIp, os.hostname());
  });

  test('metric() should pass metric options with serverIp and status as message', async ({ assert }) => {
    let capturedObj: Record<string, unknown> | undefined;
    let capturedMessage: string | undefined;
    let capturedLevel: string | undefined;

    AppLogger.logObject = async (obj: Record<string, unknown>, message: string, level?: string): Promise<void> => {
      capturedObj = obj;
      capturedMessage = message;
      capturedLevel = level;
    };

    const listener = new LogListener();
    const metricPayload: EventsList['log-metric'] = {
      code: MonitoringCode.CLICKHOUSE_INSERT_SUCCESS,
      status: 'success',
      topic: 'novio-logging',
      message: 'Inserted successfully',
      responseTime: 45,
    };

    await listener.metric(metricPayload);

    assert.equal(capturedMessage, 'success');
    assert.equal(capturedLevel, 'info');
    assert.exists(capturedObj);
    assert.equal(capturedObj?.code, MonitoringCode.CLICKHOUSE_INSERT_SUCCESS);
    assert.equal(capturedObj?.status, 'success');
    assert.equal(capturedObj?.topic, 'novio-logging');
    assert.equal(capturedObj?.responseTime, 45);
    assert.equal(capturedObj?.serverIp, os.hostname());
  });

  test('metric() should default message to info when status is not provided', async ({ assert }) => {
    let capturedMessage: string | undefined;
    let capturedLevel: string | undefined;

    AppLogger.logObject = async (_obj: Record<string, unknown>, message: string, level?: string): Promise<void> => {
      capturedMessage = message;
      capturedLevel = level;
    };

    const listener = new LogListener();
    const metricPayload = {
      code: MonitoringCode.CLICKHOUSE_INSERT_RETRY,
      topic: 'novio-logging',
    } as unknown as EventsList['log-metric'];

    await listener.metric(metricPayload);

    assert.equal(capturedMessage, 'info');
    assert.equal(capturedLevel, 'info');
  });
});
