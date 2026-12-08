import { test } from '@japa/runner';
import { LoggingConsumerHandler } from '#kafkaHandler/logging_consumer_handler';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { MonitoringCode } from '#contracts/enums/logger';
import upiService from '#services/upi_logging_service';
import notificationService from '#services/notification_logging_service';
import applicationLoggingService from '#services/application_logging_service';
import novioCoreLoggingService from '#services/novio_core_logging_service';
import MonitoringService from '#services/monitoring_service';
import type { KafkaApplicationLogPayload, KafkaLogPayload, NovioLoggingPayload } from '#types/core';

test.group('LoggingConsumerHandler', (group) => {
  const originalUpiInsert = upiService.insertLog;
  const originalNotificationInsert = notificationService.insertLog;
  const originalApplicationInsert = applicationLoggingService.insertLog;
  const originalCoreInsert = novioCoreLoggingService.insertLog;
  const originalLogMetric = MonitoringService.logMetric;

  group.teardown((): void => {
    upiService.insertLog = originalUpiInsert;
    notificationService.insertLog = originalNotificationInsert;
    applicationLoggingService.insertLog = originalApplicationInsert;
    novioCoreLoggingService.insertLog = originalCoreInsert;
    MonitoringService.logMetric = originalLogMetric;
  });

  test('handler topic should match NovioLogging topic constant', ({ assert }) => {
    const handler = new LoggingConsumerHandler();
    assert.equal(handler.topic, KafkaTopicEnum.NovioLogging);
  });

  test('process() should route UPI service log to upiLoggingService', async ({ assert }) => {
    let capturedPayload: KafkaLogPayload | undefined;
    let capturedTopic: string | undefined;

    upiService.insertLog = async (payload: KafkaLogPayload, topic?: string): Promise<boolean> => {
      capturedPayload = payload;
      capturedTopic = topic;
      return true;
    };

    const payload: NovioLoggingPayload = {
      service: ServiceEnum.UpiService,
      logType: 'COLLECT_REQUEST',
      novioCode: 'NOVIO_UPI_1',
      identifier: 'upi-id-123',
      status: 'SUCCESS',
      producedAt: '2026-08-11T12:00:00.000Z',
    };

    const handler = new LoggingConsumerHandler();
    const result = await handler.process(payload);

    assert.isTrue(result);
    assert.equal(capturedTopic, KafkaTopicEnum.NovioLogging);
    assert.deepEqual(capturedPayload, payload as unknown as KafkaLogPayload);
  });

  test('process() should route Notification service log to notificationLoggingService', async ({ assert }) => {
    let capturedPayload: KafkaLogPayload | undefined;
    let capturedTopic: string | undefined;

    notificationService.insertLog = async (payload: KafkaLogPayload, topic?: string): Promise<boolean> => {
      capturedPayload = payload;
      capturedTopic = topic;
      return true;
    };

    const payload: NovioLoggingPayload = {
      service: ServiceEnum.NotificationService,
      logType: 'SMS_OTP',
      novioCode: 'NOVIO_NOTIF_1',
      identifier: 'phone-9999',
      status: 'DELIVERED',
      producedAt: '2026-08-11T12:00:00.000Z',
    };

    const handler = new LoggingConsumerHandler();
    const result = await handler.process(payload);

    assert.isTrue(result);
    assert.equal(capturedTopic, KafkaTopicEnum.NovioLogging);
    assert.deepEqual(capturedPayload, payload as unknown as KafkaLogPayload);
  });

  test('process() should route Core service log to novioCoreLoggingService', async ({ assert }) => {
    let capturedPayload: KafkaLogPayload | undefined;
    let capturedTopic: string | undefined;

    novioCoreLoggingService.insertLog = async (payload: KafkaLogPayload, topic?: string): Promise<boolean> => {
      capturedPayload = payload;
      capturedTopic = topic;
      return true;
    };

    const payload: NovioLoggingPayload = {
      service: ServiceEnum.CoreService,
      logType: 'USER_REGISTERED',
      novioCode: 'NOVIO_CORE_1',
      identifier: 'core-id-123',
      status: 'SUCCESS',
      producedAt: '2026-08-11T12:00:00.000Z',
    };

    const handler = new LoggingConsumerHandler();
    const result = await handler.process(payload);

    assert.isTrue(result);
    assert.equal(capturedTopic, KafkaTopicEnum.NovioLogging);
    assert.deepEqual(capturedPayload, payload as unknown as KafkaLogPayload);
  });

  test('process() should route Application service log to applicationLoggingService', async ({ assert }) => {
    let capturedPayload: KafkaApplicationLogPayload | undefined;
    let capturedTopic: string | undefined;

    applicationLoggingService.insertLog = async (
      payload: KafkaApplicationLogPayload,
      topic?: string,
    ): Promise<boolean> => {
      capturedPayload = payload;
      capturedTopic = topic;
      return true;
    };

    const payload: NovioLoggingPayload = {
      service: ServiceEnum.ApplicationService,
      platform: 'web',
      level: 'INFO',
      identifier: 'session-xyz',
      status: 'success',
      producedAt: '2026-08-11T12:00:00.000Z',
    };

    const handler = new LoggingConsumerHandler();
    const result = await handler.process(payload);

    assert.isTrue(result);
    assert.equal(capturedTopic, KafkaTopicEnum.NovioLogging);
    assert.deepEqual(capturedPayload, payload as unknown as KafkaApplicationLogPayload);
  });

  test('process() should emit metric for unsupported service and return true', async ({ assert }) => {
    let capturedMetric: Record<string, unknown> | undefined;

    MonitoringService.logMetric = async (metric): Promise<void> => {
      capturedMetric = metric as unknown as Record<string, unknown>;
    };

    const payload = {
      service: 'novio-fraud-detection-service',
      eventId: 'evt-fraud-999',
      logType: 'SUSPICIOUS_LOGIN',
    } as unknown as NovioLoggingPayload;

    const handler = new LoggingConsumerHandler();
    const result = await handler.process(payload);

    assert.isTrue(result);
    assert.exists(capturedMetric);
    assert.equal(capturedMetric?.code, MonitoringCode.UNSUPPORTED_SERVICE);
    assert.equal(capturedMetric?.status, 'warn');
    assert.equal(capturedMetric?.service, 'novio-fraud-detection-service');
    assert.equal(capturedMetric?.eventId, 'evt-fraud-999');
    assert.equal(capturedMetric?.topic, KafkaTopicEnum.NovioLogging);
    assert.equal(capturedMetric?.error, 'Unsupported service type: novio-fraud-detection-service');
    assert.deepEqual(capturedMetric?.payload, payload as unknown as Record<string, unknown>);
  });
});
