import { test } from '@japa/runner';
import notificationLoggingService from '#services/notification_logging_service';
import { ClickhouseService } from '#services/clickhouse_service';
import MonitoringService from '#services/monitoring_service';
import DlqProducer from '#producers/dlq_producer';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { MonitoringCode } from '#contracts/enums/logger';
import { KafkaMessageFailureReasonEnum } from '#contracts/enums/kafka';
import type { DlqMessage, KafkaLogPayload } from '#types/core';

test.group('NotificationLoggingService', (group) => {
  const originalInsertWithRetry = ClickhouseService.insertWithRetry;
  const originalLogMetric = MonitoringService.logMetric;
  const originalSendToDlq = DlqProducer.sendToDlq;

  group.teardown((): void => {
    ClickhouseService.insertWithRetry = originalInsertWithRetry;
    MonitoringService.logMetric = originalLogMetric;
    DlqProducer.sendToDlq = originalSendToDlq;
  });

  const validPayload: KafkaLogPayload = {
    eventId: 'notif-evt-101',
    service: ServiceEnum.NotificationService,
    logType: 'PUSH_NOTIFICATION',
    novioCode: 'NOVIO_NOTIF_1',
    identifier: 'device-token-123',
    status: 'success',
    producedAt: '2026-08-11T12:00:00.000Z',
    responseTime: 110,
    request: { channel: 'fcm' },
    response: { success: 1 },
    metadata: { retryCount: 0 },
  };

  test('insertLog() should validate, transform, insert into ClickHouse and return true', async ({ assert }) => {
    let insertWithRetryCalled = false;
    let passedTopic: string | undefined;

    ClickhouseService.insertWithRetry = async (_model, _row, topic): Promise<boolean> => {
      insertWithRetryCalled = true;
      passedTopic = topic;
      return true;
    };

    const result = await notificationLoggingService.insertLog(validPayload, 'custom-notif-topic');

    assert.isTrue(result);
    assert.isTrue(insertWithRetryCalled);
    assert.equal(passedTopic, 'custom-notif-topic');
  });

  test('insertLog() should default topic to KafkaTopicEnum.NovioLogging when omitted', async ({ assert }) => {
    let passedTopic: string | undefined;

    ClickhouseService.insertWithRetry = async (_model, _row, topic): Promise<boolean> => {
      passedTopic = topic;
      return true;
    };

    const result = await notificationLoggingService.insertLog(validPayload);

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

    // Missing novioCode and producedAt
    const invalidPayload = {
      eventId: 'invalid-notif-evt',
      service: ServiceEnum.NotificationService,
      status: 'success',
    } as unknown as KafkaLogPayload;

    const result = await notificationLoggingService.insertLog(invalidPayload, 'test-notif-topic');

    assert.isFalse(result);
    assert.isFalse(dlqCalled);
    assert.exists(capturedMetric);
    assert.equal(capturedMetric?.code, MonitoringCode.LOG_VALIDATION_FAILURE);
    assert.equal(capturedMetric?.status, 'error');
    assert.equal(capturedMetric?.service, ServiceEnum.NotificationService);
    assert.equal(capturedMetric?.eventId, 'invalid-notif-evt');
    assert.equal(capturedMetric?.topic, 'test-notif-topic');
  });

  test('insertLog() should send message to DLQ and return false when ClickHouse insertion fails', async ({
    assert,
  }) => {
    ClickhouseService.insertWithRetry = async (): Promise<boolean> => false;

    let capturedDlqMessage: DlqMessage | undefined;
    DlqProducer.sendToDlq = async (msg): Promise<void> => {
      capturedDlqMessage = msg as DlqMessage;
    };

    const result = await notificationLoggingService.insertLog(validPayload, 'notif-fail-topic');

    assert.isFalse(result);
    assert.exists(capturedDlqMessage);
    assert.equal(capturedDlqMessage?.originalTopic, 'notif-fail-topic');
    assert.equal(capturedDlqMessage?.reason, KafkaMessageFailureReasonEnum.CLICKHOUSE_INSERT_FAILED);
    assert.deepEqual(capturedDlqMessage?.payload, validPayload);
    assert.equal(capturedDlqMessage?.attempts, 3);
    assert.isString(capturedDlqMessage?.failedAt);
    assert.equal(capturedDlqMessage?.error, 'Failed to insert into NotificationServiceLog after 3 retries');
  });
});
