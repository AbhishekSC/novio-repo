import { test } from '@japa/runner';
import { notificationServiceLogValidator } from '#validators/services/notification_service_log_validator';
import { upiServiceLogValidator } from '#validators/services/upi_service_log_validator';
import { novioCoreServiceLogValidator } from '#validators/services/novio_core_service_log_validator';
import { applicationLogConsumerValidator } from '#validators/services/application_log_validator';
import { ServiceEnum } from '#contracts/enums/service';

const baseServiceLog = {
  service: ServiceEnum.NotificationService,
  logType: 'PUSH_NOTIFICATION',
  novioCode: 'NOVIO_001',
  identifier: 'user-uuid-123',
  status: 'success',
  producedAt: '2026-08-10T10:00:00.000Z',
};

test.group('Notification service log validator', () => {
  test('should validate a complete valid payload', async ({ assert }) => {
    const payload = await notificationServiceLogValidator.validate({
      ...baseServiceLog,
      eventId: 'evt-001',
      errorMessage: null,
      responseTime: 150,
      request: { token: 'abc' },
      response: { status: 'ok' },
      metadata: { retryCount: 0 },
    });

    assert.equal(payload.service, ServiceEnum.NotificationService);
    assert.equal(payload.logType, 'PUSH_NOTIFICATION');
    assert.equal(payload.novioCode, 'NOVIO_001');
    assert.equal(payload.identifier, 'user-uuid-123');
    assert.equal(payload.status, 'success');
    assert.equal(payload.eventId, 'evt-001');
    assert.equal(payload.responseTime, 150);
  });

  test('should validate payload with only required fields', async ({ assert }) => {
    const payload = await notificationServiceLogValidator.validate(baseServiceLog);
    assert.equal(payload.novioCode, 'NOVIO_001');
    assert.isUndefined(payload.eventId);
    assert.isUndefined(payload.responseTime);
  });

  test('should reject payload missing novioCode', async ({ assert }) => {
    let error: { messages: Array<{ message: string; field: string }> } | undefined;

    try {
      await notificationServiceLogValidator.validate({ ...baseServiceLog, novioCode: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'novioCode'));
  });

  test('should reject payload missing logType', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await notificationServiceLogValidator.validate({ ...baseServiceLog, logType: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'logType'));
  });

  test('should reject payload missing producedAt', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await notificationServiceLogValidator.validate({ ...baseServiceLog, producedAt: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'producedAt'));
  });

  test('should trim whitespace from string fields', async ({ assert }) => {
    const payload = await notificationServiceLogValidator.validate({
      ...baseServiceLog,
      novioCode: '  NOVIO_001  ',
      identifier: '  user-uuid-123  ',
    });

    assert.equal(payload.novioCode, 'NOVIO_001');
    assert.equal(payload.identifier, 'user-uuid-123');
  });
});

test.group('UPI service log validator', () => {
  const baseUpiLog = {
    service: ServiceEnum.UpiService,
    logType: 'UPI_PAYMENT',
    novioCode: 'NOVIO_UPI_001',
    identifier: 'vpa@bank',
    status: 'success',
    producedAt: '2026-08-10T10:00:00.000Z',
  };

  test('should validate a complete valid payload', async ({ assert }) => {
    const payload = await upiServiceLogValidator.validate({
      ...baseUpiLog,
      eventId: 'upi-evt-001',
      responseTime: 200,
      errorMessage: null,
    });

    assert.equal(payload.service, ServiceEnum.UpiService);
    assert.equal(payload.logType, 'UPI_PAYMENT');
    assert.equal(payload.novioCode, 'NOVIO_UPI_001');
    assert.equal(payload.eventId, 'upi-evt-001');
  });

  test('should validate payload with only required fields', async ({ assert }) => {
    const payload = await upiServiceLogValidator.validate(baseUpiLog);
    assert.equal(payload.identifier, 'vpa@bank');
    assert.isUndefined(payload.eventId);
  });

  test('should reject payload missing novioCode', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await upiServiceLogValidator.validate({ ...baseUpiLog, novioCode: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'novioCode'));
  });

  test('should reject payload missing identifier', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await upiServiceLogValidator.validate({ ...baseUpiLog, identifier: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'identifier'));
  });
});

test.group('Application log consumer validator', () => {
  const baseAppLog = {
    service: ServiceEnum.ApplicationService,
    platform: 'web',
    level: 'INFO',
    identifier: 'session-abc-123',
    status: 'success',
    producedAt: '2026-08-10T10:00:00.000Z',
  };

  test('should validate a complete valid payload', async ({ assert }) => {
    const payload = await applicationLogConsumerValidator.validate({
      ...baseAppLog,
      eventId: 'app-evt-001',
      novioCode: 'NOVIO_APP_001',
      responseTime: 80,
      request: { endpoint: '/api/v1/logs' },
      response: { statusCode: 200 },
      metadata: { browser: 'Chrome' },
    });

    assert.equal(payload.service, ServiceEnum.ApplicationService);
    assert.equal(payload.platform, 'web');
    assert.equal(payload.level, 'INFO');
    assert.equal(payload.eventId, 'app-evt-001');
    assert.equal(payload.novioCode, 'NOVIO_APP_001');
    assert.equal(payload.responseTime, 80);
  });

  test('should validate payload with only required fields', async ({ assert }) => {
    const payload = await applicationLogConsumerValidator.validate(baseAppLog);
    assert.equal(payload.identifier, 'session-abc-123');
    assert.isUndefined(payload.eventId);
    assert.isUndefined(payload.novioCode);
  });

  test('should reject payload missing platform', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await applicationLogConsumerValidator.validate({ ...baseAppLog, platform: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'platform'));
  });

  test('should reject payload missing level', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await applicationLogConsumerValidator.validate({ ...baseAppLog, level: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'level'));
  });

  test('should reject payload missing producedAt', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await applicationLogConsumerValidator.validate({ ...baseAppLog, producedAt: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'producedAt'));
  });

  test('should allow nullable errorMessage', async ({ assert }) => {
    const payload = await applicationLogConsumerValidator.validate({
      ...baseAppLog,
      errorMessage: null,
    });

    assert.isNull(payload.errorMessage);
  });
});

test.group('Novio core service log validator', () => {
  const baseCoreLog = {
    service: ServiceEnum.CoreService,
    logType: 'USER_REGISTERED',
    novioCode: 'NOVIO_CORE_001',
    identifier: 'user_98765',
    status: 'success',
    producedAt: '2026-08-10T10:00:00.000Z',
  };

  test('should validate a complete valid payload', async ({ assert }) => {
    const payload = await novioCoreServiceLogValidator.validate({
      ...baseCoreLog,
      eventId: 'core-evt-001',
      responseTime: 95,
      errorMessage: null,
      request: { email: 'user@example.com' },
      response: { id: 101 },
      metadata: { env: 'production' },
    });

    assert.equal(payload.service, ServiceEnum.CoreService);
    assert.equal(payload.logType, 'USER_REGISTERED');
    assert.equal(payload.novioCode, 'NOVIO_CORE_001');
    assert.equal(payload.identifier, 'user_98765');
    assert.equal(payload.eventId, 'core-evt-001');
    assert.equal(payload.responseTime, 95);
  });

  test('should validate payload with only required fields', async ({ assert }) => {
    const payload = await novioCoreServiceLogValidator.validate(baseCoreLog);
    assert.equal(payload.identifier, 'user_98765');
    assert.isUndefined(payload.eventId);
  });

  test('should reject payload missing novioCode', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await novioCoreServiceLogValidator.validate({ ...baseCoreLog, novioCode: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'novioCode'));
  });

  test('should reject payload missing identifier', async ({ assert }) => {
    let error: { messages: Array<{ field: string }> } | undefined;

    try {
      await novioCoreServiceLogValidator.validate({ ...baseCoreLog, identifier: undefined });
    } catch (e) {
      error = e as typeof error;
    }

    assert.exists(error);
    assert.isTrue(error!.messages.some((m) => m.field === 'identifier'));
  });
});
