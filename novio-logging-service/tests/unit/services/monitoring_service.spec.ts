import { test } from '@japa/runner';
import MonitoringService from '#services/monitoring_service';
import { HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';
import { MonitoringCode } from '#contracts/enums/logger';
import { ServiceEnum } from '#contracts/enums/service';
import { KafkaTopicEnum } from '#contracts/constants/kafka';

test.group('MonitoringService', (group) => {
  const originalHttpContextGet = HttpContext.get;
  const originalEmitterEmit = emitter.emit;

  group.teardown((): void => {
    HttpContext.get = originalHttpContextGet;
    emitter.emit = originalEmitterEmit;
  });

  test('should emit log-metric event with http context metadata', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null =>
      ({
        request: { ip: (): string => '10.0.0.1' },
        response: { getStatus: (): number => 200 },
      }) as unknown as HttpContext;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.CLICKHOUSE_INSERT_SUCCESS,
      status: 'success',
      modelName: 'NotificationServiceLog',
      topic: KafkaTopicEnum.NovioLogging,
      message: 'Inserted successfully',
      payload: { eventId: 'evt-001' },
    });

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].event, 'log-metric');
    assert.deepEqual(emitted[0].payload, {
      code: MonitoringCode.CLICKHOUSE_INSERT_SUCCESS,
      ip: '10.0.0.1',
      statusCode: 200,
      status: 'success',
      context: 'app-monitoring',
      error: undefined,
      responseTime: undefined,
      payload: { eventId: 'evt-001' },
      response: undefined,
      service: undefined,
      eventId: undefined,
      topic: KafkaTopicEnum.NovioLogging,
      attempts: undefined,
      modelName: 'NotificationServiceLog',
      message: 'Inserted successfully',
    });
  });

  test('should emit metric even when http context is unavailable', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null => null;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.LOG_VALIDATION_FAILURE,
      status: 'error',
      service: ServiceEnum.NotificationService,
      eventId: 'evt-002',
      topic: KafkaTopicEnum.NovioLogging,
      error: { message: 'novioCode is required' },
    });

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].event, 'log-metric');
    assert.isUndefined(emitted[0].payload.ip);
    assert.isUndefined(emitted[0].payload.statusCode);
    assert.equal(emitted[0].payload.status, 'error');
    assert.equal(emitted[0].payload.service, ServiceEnum.NotificationService);
    assert.equal(emitted[0].payload.eventId, 'evt-002');
    assert.deepEqual(emitted[0].payload.error, { message: 'novioCode is required' });
  });

  test('should emit CLICKHOUSE_INSERT_RETRY metric with attempt count', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null => null;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.CLICKHOUSE_INSERT_RETRY,
      status: 'warn',
      attempts: 2,
      modelName: 'UpiServiceLog',
      topic: KafkaTopicEnum.NovioLogging,
      message: 'Insert attempt 2/3 failed',
      error: { message: 'Connection timeout' },
    });

    assert.equal(emitted[0].payload.code, MonitoringCode.CLICKHOUSE_INSERT_RETRY);
    assert.equal(emitted[0].payload.status, 'warn');
    assert.equal(emitted[0].payload.attempts, 2);
    assert.equal(emitted[0].payload.modelName, 'UpiServiceLog');
  });

  test('should emit CLICKHOUSE_INSERT_FAILURE metric after all retries exhausted', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null => null;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.CLICKHOUSE_INSERT_FAILURE,
      status: 'error',
      attempts: 3,
      modelName: 'ApplicationLog',
      topic: KafkaTopicEnum.NovioLogging,
      message: 'All 3 insert attempts failed',
      error: { message: 'ClickHouse unreachable' },
    });

    assert.equal(emitted[0].payload.code, MonitoringCode.CLICKHOUSE_INSERT_FAILURE);
    assert.equal(emitted[0].payload.status, 'error');
    assert.equal(emitted[0].payload.attempts, 3);
  });

  test('should emit UNSUPPORTED_SERVICE metric for unknown service', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null => null;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.UNSUPPORTED_SERVICE,
      status: 'warn',
      service: 'unknown-service',
      eventId: 'evt-999',
      topic: KafkaTopicEnum.NovioLogging,
      error: 'Unsupported service type: unknown-service',
    });

    assert.equal(emitted[0].payload.code, MonitoringCode.UNSUPPORTED_SERVICE);
    assert.equal(emitted[0].payload.service, 'unknown-service');
    assert.equal(emitted[0].payload.error, 'Unsupported service type: unknown-service');
  });

  test('should include response and responseTime when provided', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null => null;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.CLICKHOUSE_INSERT_SUCCESS,
      status: 'success',
      responseTime: 42,
      response: { inserted: 1 },
    });

    assert.equal(emitted[0].payload.responseTime, 42);
    assert.deepEqual(emitted[0].payload.response, { inserted: 1 });
  });
});
