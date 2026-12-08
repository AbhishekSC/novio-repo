import { test } from '@japa/runner';
import upiLoggingService from '#services/upi_logging_service';
import { ClickhouseService } from '#services/clickhouse_service';
import MonitoringService from '#services/monitoring_service';
import DlqProducer from '#producers/dlq_producer';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { MonitoringCode } from '#contracts/enums/logger';
import { KafkaMessageFailureReasonEnum } from '#contracts/enums/kafka';
import type { DlqMessage, KafkaLogPayload } from '#types/core';

test.group('UpiLoggingService', (group) => {
  const originalInsertWithRetry = ClickhouseService.insertWithRetry;
  const originalLogMetric = MonitoringService.logMetric;
  const originalSendToDlq = DlqProducer.sendToDlq;

  group.teardown((): void => {
    ClickhouseService.insertWithRetry = originalInsertWithRetry;
    MonitoringService.logMetric = originalLogMetric;
    DlqProducer.sendToDlq = originalSendToDlq;
  });

  const validPayload: KafkaLogPayload = {
    eventId: 'upi-evt-200',
    service: ServiceEnum.UpiService,
    logType: 'PAYMENT_COLLECT',
    novioCode: 'NOVIO_UPI_1',
    identifier: 'user@okhdfcbank',
    status: 'success',
    producedAt: '2026-08-11T12:00:00.000Z',
    responseTime: 250,
    request: { vpa: 'user@okhdfcbank', amount: 500 },
    response: { txnId: 'TXN123456' },
    metadata: { gateway: 'NPCI' },
  };

  test('insertLog() should validate, transform, insert into ClickHouse and return true', async ({ assert }) => {
    let insertWithRetryCalled = false;
    let passedTopic: string | undefined;

    ClickhouseService.insertWithRetry = async (_model, _row, topic): Promise<boolean> => {
      insertWithRetryCalled = true;
      passedTopic = topic;
      return true;
    };

    const result = await upiLoggingService.insertLog(validPayload, 'custom-upi-topic');

    assert.isTrue(result);
    assert.isTrue(insertWithRetryCalled);
    assert.equal(passedTopic, 'custom-upi-topic');
  });

  test('insertLog() should default topic to KafkaTopicEnum.NovioLogging when omitted', async ({ assert }) => {
    let passedTopic: string | undefined;

    ClickhouseService.insertWithRetry = async (_model, _row, topic): Promise<boolean> => {
      passedTopic = topic;
      return true;
    };

    const result = await upiLoggingService.insertLog(validPayload);

    assert.isTrue(result);
    assert.equal(passedTopic, KafkaTopicEnum.NovioLogging);
  });

  test('insertLog() should handle validation failure, emit LOG_VALIDATION_FAILURE metric, and return false', async ({
    assert,
  }) => {
    let capturedMetric: Record<string, unknown> | undefined;
    MonitoringService.logMetric = async (metric): Promise<void> => {
      capturedMetric = metric as unknown as Record<string, unknown>;
    };

    let dlqCalled = false;
    DlqProducer.sendToDlq = async (): Promise<void> => {
      dlqCalled = true;
    };

    // Missing novioCode and identifier
    const invalidPayload = {
      eventId: 'invalid-upi-evt',
      service: ServiceEnum.UpiService,
      status: 'success',
    } as unknown as KafkaLogPayload;

    const result = await upiLoggingService.insertLog(invalidPayload, 'test-upi-topic');

    assert.isFalse(result);
    assert.isFalse(dlqCalled);
    assert.exists(capturedMetric);
    assert.equal(capturedMetric?.code, MonitoringCode.LOG_VALIDATION_FAILURE);
    assert.equal(capturedMetric?.status, 'error');
    assert.equal(capturedMetric?.service, ServiceEnum.UpiService);
    assert.equal(capturedMetric?.eventId, 'invalid-upi-evt');
    assert.equal(capturedMetric?.topic, 'test-upi-topic');
  });

  test('insertLog() should send message to DLQ and return false when ClickHouse insertion fails', async ({
    assert,
  }) => {
    ClickhouseService.insertWithRetry = async (): Promise<boolean> => false;

    let capturedDlqMessage: DlqMessage | undefined;
    DlqProducer.sendToDlq = async (msg): Promise<void> => {
      capturedDlqMessage = msg as DlqMessage;
    };

    const result = await upiLoggingService.insertLog(validPayload, 'upi-fail-topic');

    assert.isFalse(result);
    assert.exists(capturedDlqMessage);
    assert.equal(capturedDlqMessage?.originalTopic, 'upi-fail-topic');
    assert.equal(capturedDlqMessage?.reason, KafkaMessageFailureReasonEnum.CLICKHOUSE_INSERT_FAILED);
    assert.deepEqual(capturedDlqMessage?.payload, validPayload);
    assert.equal(capturedDlqMessage?.attempts, 3);
    assert.isString(capturedDlqMessage?.failedAt);
    assert.equal(capturedDlqMessage?.error, 'Failed to insert into UpiServiceLog after 3 retries');
  });
});
