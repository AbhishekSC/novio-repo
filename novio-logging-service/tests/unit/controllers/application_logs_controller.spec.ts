import { test } from '@japa/runner';
import ApplicationLogsController from '#controllers/application_logs_controller';
import applicationLogProducer from '#producers/application_log_producer';
import CommonHelper from '#helpers/common';
import { PlatformEnum, ApplicationLogLevelEnum } from '#contracts/enums/core';
import { ServiceEnum } from '#contracts/enums/service';
import { LOG_RESPONSE_MESSAGES } from '#contracts/constants/constants';
import type { HttpContext } from '@adonisjs/core/http';
import type { KafkaApplicationLogPayload } from '#types/core';
import { DateTime } from 'luxon';

test.group('ApplicationLogsController', (group) => {
  const originalPublishLog = applicationLogProducer.publishLog;
  const originalUniqueString = CommonHelper.uniqueString;

  group.teardown((): void => {
    applicationLogProducer.publishLog = originalPublishLog;
    CommonHelper.uniqueString = originalUniqueString;
  });

  const createHttpContext = (body: Record<string, unknown>): HttpContext =>
    ({
      request: {
        all: (): Record<string, unknown> => body,
      },
    }) as unknown as HttpContext;

  test('store() should validate, publish kafka payload, and return 200 OK with full payload', async ({ assert }) => {
    let capturedPayload: KafkaApplicationLogPayload | undefined;

    applicationLogProducer.publishLog = async (payload: KafkaApplicationLogPayload): Promise<void> => {
      capturedPayload = payload;
    };

    CommonHelper.uniqueString = (): string => 'mocked-event-id-12345';

    const fullPayload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      level: ApplicationLogLevelEnum.INFO,
      identifier: 'user-session-123',
      status: 'success',
      errorMessage: 'Sample warning/error message',
      responseTime: 145,
      request: { endpoint: '/api/v1/orders', method: 'POST', body: { orderId: '1001' } },
      response: { statusCode: 200, success: true },
      metadata: { ip: '10.0.0.5', userAgent: 'Mozilla/5.0' },
      producedAt: '2026-08-11T10:30:00.000Z',
    };

    const controller = new ApplicationLogsController();
    const result = await controller.store(createHttpContext(fullPayload));

    assert.equal(result.status, 200);
    assert.equal(result.message, LOG_RESPONSE_MESSAGES.APPLICATION_LOG_SUCCESS);
    assert.deepEqual(result.data, {
      eventId: 'mocked-event-id-12345',
      queued: true,
    });

    assert.exists(capturedPayload);
    assert.equal(capturedPayload?.eventId, 'mocked-event-id-12345');
    assert.equal(capturedPayload?.producedAt, '2026-08-11T10:30:00.000Z');
    assert.equal(capturedPayload?.service, ServiceEnum.ApplicationService);
    assert.equal(capturedPayload?.platform, PlatformEnum.WEB);
    assert.equal(capturedPayload?.level, ApplicationLogLevelEnum.INFO);
    assert.equal(capturedPayload?.novioCode, '');
    assert.equal(capturedPayload?.identifier, 'user-session-123');
    assert.equal(capturedPayload?.status, 'success');
    assert.equal(capturedPayload?.errorMessage, 'Sample warning/error message');
    assert.equal(capturedPayload?.responseTime, 145);
    assert.deepEqual(capturedPayload?.request, {
      endpoint: '/api/v1/orders',
      method: 'POST',
      body: { orderId: '1001' },
    });
    assert.deepEqual(capturedPayload?.response, { statusCode: 200, success: true });
    assert.deepEqual(capturedPayload?.metadata, { ip: '10.0.0.5', userAgent: 'Mozilla/5.0' });
  });

  test('store() should apply default values when optional fields are omitted', async ({ assert }) => {
    let capturedPayload: KafkaApplicationLogPayload | undefined;

    applicationLogProducer.publishLog = async (payload: KafkaApplicationLogPayload): Promise<void> => {
      capturedPayload = payload;
    };

    CommonHelper.uniqueString = (): string => 'default-event-id-999';

    const minimalPayload: Record<string, unknown> = {
      platform: PlatformEnum.APP,
      level: ApplicationLogLevelEnum.ERROR,
      identifier: 'mobile-device-uuid',
      status: 'failed',
    };

    const controller = new ApplicationLogsController();
    const result = await controller.store(createHttpContext(minimalPayload));

    assert.equal(result.status, 200);
    assert.equal(result.message, LOG_RESPONSE_MESSAGES.APPLICATION_LOG_SUCCESS);
    assert.deepEqual(result.data, {
      eventId: 'default-event-id-999',
      queued: true,
    });

    assert.exists(capturedPayload);
    assert.equal(capturedPayload?.eventId, 'default-event-id-999');
    assert.isNull(capturedPayload?.errorMessage);
    assert.equal(capturedPayload?.responseTime, 0);
    assert.deepEqual(capturedPayload?.request, {});
    assert.deepEqual(capturedPayload?.response, {});
    assert.deepEqual(capturedPayload?.metadata, {});
    assert.isString(capturedPayload?.producedAt);
    assert.isTrue(DateTime.fromISO(capturedPayload?.producedAt as string).isValid);
  });

  test('store() should generate a unique 16-character eventId using default CommonHelper when not mocked', async ({
    assert,
  }) => {
    let capturedPayload: KafkaApplicationLogPayload | undefined;

    applicationLogProducer.publishLog = async (payload: KafkaApplicationLogPayload): Promise<void> => {
      capturedPayload = payload;
    };

    // Restore real uniqueString generator
    CommonHelper.uniqueString = originalUniqueString;

    const payload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      level: ApplicationLogLevelEnum.DEBUG,
      identifier: 'trace-test-identifier',
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    const result = await controller.store(createHttpContext(payload));

    const eventId = (result.data as { eventId: string }).eventId;
    assert.isString(eventId);
    assert.equal(eventId.length, 16);
    assert.equal(capturedPayload?.eventId, eventId);
  });

  test('store() should reject when platform is missing', async ({ assert }) => {
    let publishCalled = false;
    applicationLogProducer.publishLog = async (): Promise<void> => {
      publishCalled = true;
    };

    const invalidPayload: Record<string, unknown> = {
      level: ApplicationLogLevelEnum.INFO,
      identifier: 'test-id',
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    let hasThrown = false;

    try {
      await controller.store(createHttpContext(invalidPayload));
    } catch {
      hasThrown = true;
    }

    assert.isTrue(hasThrown);
    assert.isFalse(publishCalled);
  });

  test('store() should reject when platform is an invalid enum value', async ({ assert }) => {
    let publishCalled = false;
    applicationLogProducer.publishLog = async (): Promise<void> => {
      publishCalled = true;
    };

    const invalidPayload: Record<string, unknown> = {
      platform: 'invalid_platform_type',
      level: ApplicationLogLevelEnum.INFO,
      identifier: 'test-id',
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    let hasThrown = false;

    try {
      await controller.store(createHttpContext(invalidPayload));
    } catch {
      hasThrown = true;
    }

    assert.isTrue(hasThrown);
    assert.isFalse(publishCalled);
  });

  test('store() should reject when level is missing', async ({ assert }) => {
    let publishCalled = false;
    applicationLogProducer.publishLog = async (): Promise<void> => {
      publishCalled = true;
    };

    const invalidPayload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      identifier: 'test-id',
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    let hasThrown = false;

    try {
      await controller.store(createHttpContext(invalidPayload));
    } catch {
      hasThrown = true;
    }

    assert.isTrue(hasThrown);
    assert.isFalse(publishCalled);
  });

  test('store() should reject when level is an invalid enum value', async ({ assert }) => {
    let publishCalled = false;
    applicationLogProducer.publishLog = async (): Promise<void> => {
      publishCalled = true;
    };

    const invalidPayload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      level: 'FATAL',
      identifier: 'test-id',
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    let hasThrown = false;

    try {
      await controller.store(createHttpContext(invalidPayload));
    } catch {
      hasThrown = true;
    }

    assert.isTrue(hasThrown);
    assert.isFalse(publishCalled);
  });

  test('store() should reject when identifier is missing', async ({ assert }) => {
    let publishCalled = false;
    applicationLogProducer.publishLog = async (): Promise<void> => {
      publishCalled = true;
    };

    const invalidPayload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      level: ApplicationLogLevelEnum.INFO,
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    let hasThrown = false;

    try {
      await controller.store(createHttpContext(invalidPayload));
    } catch {
      hasThrown = true;
    }

    assert.isTrue(hasThrown);
    assert.isFalse(publishCalled);
  });

  test('store() should reject when status is missing', async ({ assert }) => {
    let publishCalled = false;
    applicationLogProducer.publishLog = async (): Promise<void> => {
      publishCalled = true;
    };

    const invalidPayload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      level: ApplicationLogLevelEnum.INFO,
      identifier: 'user-id-123',
    };

    const controller = new ApplicationLogsController();
    let hasThrown = false;

    try {
      await controller.store(createHttpContext(invalidPayload));
    } catch {
      hasThrown = true;
    }

    assert.isTrue(hasThrown);
    assert.isFalse(publishCalled);
  });

  test('store() should propagate error if applicationLogProducer.publishLog throws an exception', async ({
    assert,
  }) => {
    applicationLogProducer.publishLog = async (): Promise<void> => {
      throw new Error('Kafka connection timeout');
    };

    const validPayload: Record<string, unknown> = {
      platform: PlatformEnum.WEB,
      level: ApplicationLogLevelEnum.INFO,
      identifier: 'user-id-123',
      status: 'success',
    };

    const controller = new ApplicationLogsController();
    let thrownError: Error | undefined;

    try {
      await controller.store(createHttpContext(validPayload));
    } catch (error: unknown) {
      if (error instanceof Error) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.equal(thrownError?.message, 'Kafka connection timeout');
  });
});
