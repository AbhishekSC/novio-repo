import { test } from '@japa/runner';
import MonitoringService from '#services/monitoring_service';
import { HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

test.group('MonitoringService', (group) => {
  const originalHttpContextGet = HttpContext.get;
  const originalEmitterEmit = emitter.emit;

  group.teardown((): void => {
    HttpContext.get = originalHttpContextGet;
    emitter.emit = originalEmitterEmit;
  });

  test('should emit metric with http context metadata', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null =>
      ({
        request: { ip: (): string => '127.0.0.1' },
        response: { getStatus: (): number => 201 },
      }) as unknown as HttpContext;

    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.FIREBASE_SEND_NOTIFICATION,
      novioCode: 'NOVIO_1',
      status: 'success',
      responseTime: 25,
      payload: { foo: 'bar' },
      response: { ok: true },
      error: {},
      idempotencyKey: 'IDEMP_1',
    });

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].event, 'log-metric');
    assert.deepEqual(emitted[0].payload, {
      code: MonitoringCode.FIREBASE_SEND_NOTIFICATION,
      ip: '127.0.0.1',
      statusCode: 201,
      status: 'success',
      context: 'app-monitoring',
      error: {},
      responseTime: 25,
      payload: { foo: 'bar' },
      response: { ok: true },
      idempotencyKey: 'IDEMP_1',
    });
  });

  test('should emit metric even when http context is unavailable', async ({ assert }) => {
    const emitted: Array<{ event: string; payload: Record<string, unknown> }> = [];

    HttpContext.get = (): HttpContext | null => null;
    emitter.emit = ((event: string, payload: Record<string, unknown>): void => {
      emitted.push({ event, payload });
    }) as typeof emitter.emit;

    await MonitoringService.logMetric({
      code: MonitoringCode.CLEVERTAP_UPLOAD_EVENT,
      novioCode: 'NOVIO_2',
      status: 'error',
    });

    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].payload.ip, undefined);
    assert.equal(emitted[0].payload.statusCode, undefined);
    assert.equal(emitted[0].payload.status, 'error');
  });
});
