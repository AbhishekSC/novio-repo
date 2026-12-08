/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from '@japa/runner';
import { BaseClickhouseModel } from '#models/clickhouse/base_clickhouse_model';
import ApplicationLog from '#models/clickhouse/application_log';
import NotificationServiceLog from '#models/clickhouse/notification_service_log';
import UpiServiceLog from '#models/clickhouse/upi_service_log';
import NovioCoreServiceLog from '#models/clickhouse/novio_core_service_log';
import { type KafkaLogPayload, type KafkaApplicationLogPayload, type ServiceLogRow } from '#types/core';
import { DATE_FORMAT_STANDARD } from '#contracts/constants/constants';
import { DateTime } from 'luxon';
import clickhouse from 'adonisjs-clickhouse/services/main';

const baseKafkaLogPayload: KafkaLogPayload = {
  eventId: 'evt-abc-123',
  service: 'novio-notification-service',
  logType: 'PUSH_NOTIFICATION',
  novioCode: 'NOVIO_001',
  identifier: 'user-uuid-456',
  status: 'success',
  errorMessage: null,
  responseTime: 120,
  request: { token: 'fcm-token' },
  response: { messageId: 'msg-1' },
  metadata: { retryCount: 0 },
  producedAt: '2026-08-10 10:00:00',
};

const baseKafkaAppLogPayload: KafkaApplicationLogPayload = {
  eventId: 'app-evt-789',
  service: 'novio-application-service',
  platform: 'web',
  level: 'INFO',
  novioCode: 'NOVIO_APP_001',
  identifier: 'session-xyz',
  status: 'success',
  errorMessage: null,
  responseTime: 80,
  request: { endpoint: '/api/v1/logs' },
  response: { queued: true },
  metadata: { browser: 'Chrome' },
  producedAt: '2026-08-10 10:00:00',
};

test.group('BaseClickhouseModel.toServiceLogClickhouseRow', () => {
  test('should map all KafkaLogPayload fields to ServiceLogRow correctly', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow(baseKafkaLogPayload);

    assert.equal(row.event_id, 'evt-abc-123');
    assert.equal(row.novio_code, 'NOVIO_001');
    assert.equal(row.log_type, 'PUSH_NOTIFICATION');
    assert.equal(row.identifier, 'user-uuid-456');
    assert.equal(row.status, 'success');
    assert.equal(row.error_message, '');
    assert.equal(row.response_time, 120);
    assert.equal(row.request, JSON.stringify({ token: 'fcm-token' }));
    assert.equal(row.response, JSON.stringify({ messageId: 'msg-1' }));
    assert.deepEqual(row.metadata, { retryCount: 0 });
    assert.equal(row.produced_at, '2026-08-10 10:00:00');
  });

  test('should auto-generate event_id when not provided in payload', ({ assert }) => {
    const payload = { ...baseKafkaLogPayload, eventId: undefined };
    const row = BaseClickhouseModel.toServiceLogClickhouseRow(payload);

    assert.isString(row.event_id);
    assert.equal(row.event_id.length, 16);
  });

  test('should default error_message to empty string when null', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow({
      ...baseKafkaLogPayload,
      errorMessage: null,
    });
    assert.equal(row.error_message, '');
  });

  test('should default error_message to empty string when undefined', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow({
      ...baseKafkaLogPayload,
      errorMessage: undefined,
    });
    assert.equal(row.error_message, '');
  });

  test('should default response_time to 0 when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow({
      ...baseKafkaLogPayload,
      responseTime: undefined,
    });
    assert.equal(row.response_time, 0);
  });

  test('should default request to "{}" when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow({
      ...baseKafkaLogPayload,
      request: undefined,
    });
    assert.equal(row.request, '{}');
  });

  test('should default response to "{}" when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow({
      ...baseKafkaLogPayload,
      response: undefined,
    });
    assert.equal(row.response, '{}');
  });

  test('should default metadata to empty object when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow({
      ...baseKafkaLogPayload,
      metadata: undefined,
    });
    assert.deepEqual(row.metadata, {});
  });

  test('should use provided ingestedAt value when supplied', ({ assert }) => {
    const ingestedAt = '2026-08-10 12:00:00';
    const row = BaseClickhouseModel.toServiceLogClickhouseRow(baseKafkaLogPayload, ingestedAt);
    assert.equal(row.ingested_at, ingestedAt);
  });

  test('should auto-generate ingested_at in standard date format when not supplied', ({ assert }) => {
    const row = BaseClickhouseModel.toServiceLogClickhouseRow(baseKafkaLogPayload);
    const parsed = DateTime.fromFormat(row.ingested_at, DATE_FORMAT_STANDARD);
    assert.isTrue(parsed.isValid);
  });
});

test.group('BaseClickhouseModel.toApplicationLogClickhouseRow', () => {
  test('should map all KafkaApplicationLogPayload fields to ApplicationLogRow correctly', ({ assert }) => {
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow(baseKafkaAppLogPayload);

    assert.equal(row.event_id, 'app-evt-789');
    assert.equal(row.novio_code, 'NOVIO_APP_001');
    assert.equal(row.platform, 'web');
    assert.equal(row.level, 'INFO');
    assert.equal(row.identifier, 'session-xyz');
    assert.equal(row.status, 'success');
    assert.equal(row.error_message, '');
    assert.equal(row.response_time, 80);
    assert.equal(row.request, JSON.stringify({ endpoint: '/api/v1/logs' }));
    assert.equal(row.response, JSON.stringify({ queued: true }));
    assert.deepEqual(row.metadata, { browser: 'Chrome' });
    assert.equal(row.produced_at, '2026-08-10 10:00:00');
  });

  test('should auto-generate event_id when not provided', ({ assert }) => {
    const payload = { ...baseKafkaAppLogPayload, eventId: undefined };
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow(payload);

    assert.isString(row.event_id);
    assert.equal(row.event_id.length, 16);
  });

  test('should default novio_code to empty string when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow({
      ...baseKafkaAppLogPayload,
      novioCode: undefined,
    });
    assert.equal(row.novio_code, '');
  });

  test('should default error_message to empty string when null', ({ assert }) => {
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow({
      ...baseKafkaAppLogPayload,
      errorMessage: null,
    });
    assert.equal(row.error_message, '');
  });

  test('should default response_time to 0 when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow({
      ...baseKafkaAppLogPayload,
      responseTime: undefined,
    });
    assert.equal(row.response_time, 0);
  });

  test('should default request to "{}" when not provided', ({ assert }) => {
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow({
      ...baseKafkaAppLogPayload,
      request: undefined,
    });
    assert.equal(row.request, '{}');
  });

  test('should use provided ingestedAt when supplied', ({ assert }) => {
    const ingestedAt = '2026-08-10 15:30:00';
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow(baseKafkaAppLogPayload, ingestedAt);
    assert.equal(row.ingested_at, ingestedAt);
  });

  test('should auto-generate ingested_at in standard date format when not supplied', ({ assert }) => {
    const row = BaseClickhouseModel.toApplicationLogClickhouseRow(baseKafkaAppLogPayload);
    const parsed = DateTime.fromFormat(row.ingested_at, DATE_FORMAT_STANDARD);
    assert.isTrue(parsed.isValid);
  });
});

test.group('ClickHouse model table names', () => {
  test('ApplicationLog table should be tbl_application_logs', ({ assert }) => {
    assert.equal(ApplicationLog.table, 'tbl_application_logs');
  });

  test('NotificationServiceLog table should be tbl_notification_service_logs', ({ assert }) => {
    assert.equal(NotificationServiceLog.table, 'tbl_notification_service_logs');
  });

  test('UpiServiceLog table should be tbl_upi_service_logs', ({ assert }) => {
    assert.equal(UpiServiceLog.table, 'tbl_upi_service_logs');
  });

  test('NovioCoreServiceLog table should be tbl_novio_core_service_logs', ({ assert }) => {
    assert.equal(NovioCoreServiceLog.table, 'tbl_novio_core_service_logs');
  });
});

test.group('BaseClickhouseModel.insert', (group) => {
  const originalInsert = clickhouse.insert;

  group.teardown(() => {
    clickhouse.insert = originalInsert;
  });

  test('should call clickhouse.insert with table, values and JSONEachRow format', async ({ assert }) => {
    const calls: Array<{ table: string; values: unknown[]; format: string }> = [];

    clickhouse.insert = (async (params: { table: string; values: unknown[]; format: string }) => {
      calls.push(params);
    }) as typeof clickhouse.insert;

    const row = BaseClickhouseModel.toServiceLogClickhouseRow(baseKafkaLogPayload) as ServiceLogRow;
    await ApplicationLog.insert([row]);

    assert.equal(calls.length, 1);
    assert.equal(calls[0].table, 'tbl_application_logs');
    assert.deepEqual(calls[0].values, [row]);
    assert.equal(calls[0].format, 'JSONEachRow');
  });

  test('should call clickhouse.insert with the correct table for NotificationServiceLog', async ({ assert }) => {
    const calls: Array<{ table: string }> = [];

    clickhouse.insert = (async (params: { table: string; values: unknown[]; format: string }) => {
      calls.push(params);
    }) as typeof clickhouse.insert;

    const row = BaseClickhouseModel.toServiceLogClickhouseRow(baseKafkaLogPayload) as ServiceLogRow;
    await NotificationServiceLog.insert([row]);

    assert.equal(calls[0].table, 'tbl_notification_service_logs');
  });

  test('should propagate clickhouse.insert errors', async ({ assert }) => {
    clickhouse.insert = (async () => {
      throw new Error('ClickHouse connection refused');
    }) as unknown as typeof clickhouse.insert;

    let thrownError: Error | undefined;
    try {
      await ApplicationLog.insert([
        BaseClickhouseModel.toServiceLogClickhouseRow(baseKafkaLogPayload) as ServiceLogRow,
      ]);
    } catch (e) {
      thrownError = e as Error;
    }

    assert.exists(thrownError);
    assert.include(thrownError!.message, 'ClickHouse connection refused');
  });
});

test.group('BaseClickhouseModel.count', (group) => {
  const originalQuery = clickhouse.query;

  group.teardown(() => {
    clickhouse.query = originalQuery;
  });

  test('should return numeric count from ClickHouse query result', async ({ assert }) => {
    clickhouse.query = (() => ({
      toJSONEachRow: async () => [{ total: '42' }],
    })) as unknown as typeof clickhouse.query;

    const count = await ApplicationLog.count();
    assert.equal(count, 42);
  });

  test('should return 0 when query result is empty', async ({ assert }) => {
    clickhouse.query = (() => ({
      toJSONEachRow: async () => [],
    })) as unknown as typeof clickhouse.query;

    const count = await ApplicationLog.count();
    assert.equal(count, 0);
  });

  test('should query with correct SELECT statement referencing the model table', async ({ assert }) => {
    let capturedQuery = '';

    clickhouse.query = ((params: { query: string }) => {
      capturedQuery = params.query;
      return { toJSONEachRow: async () => [{ total: '0' }] };
    }) as unknown as typeof clickhouse.query;

    await NotificationServiceLog.count();

    assert.include(capturedQuery, 'tbl_notification_service_logs');
    assert.include(capturedQuery, 'SELECT count()');
  });

  test('should propagate clickhouse.query errors', async ({ assert }) => {
    clickhouse.query = (() => {
      throw new Error('ClickHouse query failed');
    }) as unknown as typeof clickhouse.query;

    let thrownError: Error | undefined;
    try {
      await ApplicationLog.count();
    } catch (e) {
      thrownError = e as Error;
    }

    assert.exists(thrownError);
    assert.include(thrownError!.message, 'ClickHouse query failed');
  });
});
