import { test } from '@japa/runner';
import { ClickhouseService } from '#services/clickhouse_service';
import MonitoringService from '#services/monitoring_service';
import CommonHelper from '#helpers/common';
import { MonitoringCode } from '#contracts/enums/logger';
import { BaseClickhouseModel } from '#models/clickhouse/base_clickhouse_model';
import type { ServiceLogRow } from '#types/core';

class MockLogModel extends BaseClickhouseModel {
  public static insertCallCount = 0;

  public static shouldFailCount = 0;

  public static failWithNonError = false;

  public static override async insert(_rows: unknown[]): Promise<void> {
    this.insertCallCount++;
    if (this.insertCallCount <= this.shouldFailCount) {
      if (this.failWithNonError) {
        throw 'Raw string DB error';
      }
      throw new Error(`ClickHouse connection timeout on attempt ${this.insertCallCount}`);
    }
  }
}

test.group('ClickhouseService.insertWithRetry', (group) => {
  const originalLogMetric = MonitoringService.logMetric;
  const originalDelay = CommonHelper.delay;

  group.each.setup((): void => {
    MockLogModel.insertCallCount = 0;
    MockLogModel.shouldFailCount = 0;
    MockLogModel.failWithNonError = false;
    CommonHelper.delay = async (): Promise<void> => {};
  });

  group.teardown((): void => {
    MonitoringService.logMetric = originalLogMetric;
    CommonHelper.delay = originalDelay;
  });

  const sampleRow: ServiceLogRow = {
    event_id: 'evt-test-123',
    produced_at: '2026-08-11 10:00:00',
    log_type: 'AUTH',
    novio_code: 'NOVIO_001',
    identifier: 'usr-456',
    status: 'success',
    error_message: '',
    response_time: 50,
    request: '{}',
    response: '{}',
    metadata: {},
    ingested_at: '2026-08-11 10:00:01',
  };

  test('should succeed on first attempt without retries', async ({ assert }) => {
    const emittedMetrics: Record<string, unknown>[] = [];
    MonitoringService.logMetric = async (metric): Promise<void> => {
      emittedMetrics.push(metric as unknown as Record<string, unknown>);
    };

    const result = await ClickhouseService.insertWithRetry(MockLogModel, sampleRow, 'novio-logging-topic');

    assert.isTrue(result);
    assert.equal(MockLogModel.insertCallCount, 1);
    assert.equal(emittedMetrics.length, 1);
    assert.equal(emittedMetrics[0].code, MonitoringCode.CLICKHOUSE_INSERT_SUCCESS);
    assert.equal(emittedMetrics[0].status, 'success');
    assert.equal(emittedMetrics[0].modelName, 'MockLogModel');
    assert.equal(emittedMetrics[0].topic, 'novio-logging-topic');
    assert.deepEqual(emittedMetrics[0].payload, { eventId: 'evt-test-123' });
  });

  test('should retry and succeed on second attempt', async ({ assert }) => {
    MockLogModel.shouldFailCount = 1;

    const emittedMetrics: Record<string, unknown>[] = [];
    MonitoringService.logMetric = async (metric): Promise<void> => {
      emittedMetrics.push(metric as unknown as Record<string, unknown>);
    };

    let delayCalledTimes = 0;
    CommonHelper.delay = async (): Promise<void> => {
      delayCalledTimes++;
    };

    const result = await ClickhouseService.insertWithRetry(MockLogModel, sampleRow, 'novio-logging-topic');

    assert.isTrue(result);
    assert.equal(MockLogModel.insertCallCount, 2);
    assert.equal(delayCalledTimes, 1);
    assert.equal(emittedMetrics.length, 2);

    // First metric should be retry warning
    assert.equal(emittedMetrics[0].code, MonitoringCode.CLICKHOUSE_INSERT_RETRY);
    assert.equal(emittedMetrics[0].status, 'warn');
    assert.equal(emittedMetrics[0].attempts, 1);

    // Second metric should be success
    assert.equal(emittedMetrics[1].code, MonitoringCode.CLICKHOUSE_INSERT_SUCCESS);
    assert.equal(emittedMetrics[1].status, 'success');
  });

  test('should exhaust all 3 retries and return false on persistent failure', async ({ assert }) => {
    MockLogModel.shouldFailCount = 3;

    const emittedMetrics: Record<string, unknown>[] = [];
    MonitoringService.logMetric = async (metric): Promise<void> => {
      emittedMetrics.push(metric as unknown as Record<string, unknown>);
    };

    let delayCalledTimes = 0;
    CommonHelper.delay = async (): Promise<void> => {
      delayCalledTimes++;
    };

    const result = await ClickhouseService.insertWithRetry(MockLogModel, sampleRow, 'novio-logging-topic');

    assert.isFalse(result);
    assert.equal(MockLogModel.insertCallCount, 3);
    assert.equal(delayCalledTimes, 2); // Delays between attempt 1->2 and 2->3, not after attempt 3

    // 3 retry warnings + 1 final failure metric = 4 metrics
    assert.equal(emittedMetrics.length, 4);

    assert.equal(emittedMetrics[0].code, MonitoringCode.CLICKHOUSE_INSERT_RETRY);
    assert.equal(emittedMetrics[0].attempts, 1);

    assert.equal(emittedMetrics[1].code, MonitoringCode.CLICKHOUSE_INSERT_RETRY);
    assert.equal(emittedMetrics[1].attempts, 2);

    assert.equal(emittedMetrics[2].code, MonitoringCode.CLICKHOUSE_INSERT_RETRY);
    assert.equal(emittedMetrics[2].attempts, 3);

    assert.equal(emittedMetrics[3].code, MonitoringCode.CLICKHOUSE_INSERT_FAILURE);
    assert.equal(emittedMetrics[3].status, 'error');
    assert.equal(emittedMetrics[3].attempts, 3);
    assert.equal(emittedMetrics[3].message, 'All 3 insert attempts failed for MockLogModel');
  });

  test('should handle non-Error thrown objects gracefully', async ({ assert }) => {
    MockLogModel.shouldFailCount = 3;
    MockLogModel.failWithNonError = true;

    const emittedMetrics: Record<string, unknown>[] = [];
    MonitoringService.logMetric = async (metric): Promise<void> => {
      emittedMetrics.push(metric as unknown as Record<string, unknown>);
    };

    const result = await ClickhouseService.insertWithRetry(MockLogModel, sampleRow, 'novio-logging-topic');

    assert.isFalse(result);
    assert.equal(emittedMetrics.length, 4);
    assert.deepEqual(emittedMetrics[0].error, { message: 'Raw string DB error' });
    assert.deepEqual(emittedMetrics[3].error, { message: 'Raw string DB error' });
  });
});
