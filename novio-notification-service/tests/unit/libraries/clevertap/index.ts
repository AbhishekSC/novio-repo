import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import CleverTapEventService from '#libraries/clevertap/index';
import NotificationLog from '#models/notification_log';
import MonitoringService from '#services/monitoring_service';
import { CleverTapApiResponseStatusEnum, NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { type BaseEnhancedModelType } from '#models/base_enhanced_model';
import { type ModelAttributes } from '@adonisjs/lucid/types/model';
import UploadEventService from '#libraries/clevertap/trigger_event/base';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import UploadProfileService from '#libraries/clevertap/trigger_profile/base';
import { type NotificationAttemptEntry } from '#types/core';

function spyOn<T extends object, K extends keyof T>(
  obj: T,
  methodName: K,
  mockImplementation?: T[K],
): { calls: unknown[][]; restore(): void } {
  const original = obj[methodName];
  const calls: unknown[][] = [];
  const spy = function (this: unknown, ...args: unknown[]): unknown {
    calls.push(args);
    if (mockImplementation && typeof mockImplementation === 'function') {
      return (mockImplementation as (...args: unknown[]) => unknown).apply(this, args);
    }
    if (typeof original === 'function') {
      return (original as (...args: unknown[]) => unknown).apply(this, args);
    }
    return undefined;
  };
  obj[methodName] = spy as unknown as T[K];
  return {
    calls,
    restore: (): void => {
      obj[methodName] = original;
    },
  };
}

async function mockValidateCreate<M extends BaseEnhancedModelType, MA extends ModelAttributes<InstanceType<M>>>(
  this: M,
  _values: Partial<MA>,
): Promise<InstanceType<M>> {
  return {} as unknown as InstanceType<M>;
}

// ─── uploadEvent ─────────────────────────────────────────────────────────────

test.group('CleverTapEventService uploadEvent', (group) => {
  let logMetricSpy: ReturnType<typeof spyOn>;
  let validateCreateSpy: ReturnType<typeof spyOn>;

  group.each.setup(() => {
    logMetricSpy = spyOn(MonitoringService, 'logMetric', async () => {});
    validateCreateSpy = spyOn(NotificationLog, 'validateCreate', mockValidateCreate);
  });

  group.each.teardown(() => {
    logMetricSpy.restore();
    validateCreateSpy.restore();
  });

  test('should upload event successfully and log success metric without DB entry', async ({ assert }) => {
    const callSpy = spyOn(UploadEventService.prototype, 'call', async (data) => ({
      requestRaw: JSON.stringify(data),
      responseRaw: '{}',
      response: { status: CleverTapApiResponseStatusEnum.SUCCESS, processed: 1, unprocessed: [] },
      responseTime: 150,
    }));

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-1',
      eventName: 'Login',
      eventData: { method: 'google' },
    };

    await CleverTapEventService.uploadEvent({
      payload,
      novioCode: 'NOVIO123',
      eventId: 'evt-001',
      idempotencyKey: 'idem-001',
      timestamp: 1720252800000,
    });

    assert.equal(callSpy.calls.length, 1);
    assert.deepEqual(callSpy.calls[0][0], { ...payload, timestamp: payload.timestamp / 1000 });

    // No DB entry on success
    assert.equal(validateCreateSpy.calls.length, 0);

    // Monitoring metric logged
    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.code, MonitoringCode.CLEVERTAP_UPLOAD_EVENT);
    assert.equal(metric.novioCode, 'NOVIO123');
    assert.equal(metric.idempotencyKey, 'idem-001');
    assert.equal(metric.status, 'success');
    assert.deepEqual(metric.payload, payload);
    assert.equal(metric.responseTime, 150);
    assert.deepEqual(metric.error, {});

    callSpy.restore();
  });

  test('should upload event successfully with default parameters', async ({ assert }) => {
    const callSpy = spyOn(UploadEventService.prototype, 'call', async () => ({
      requestRaw: '{}',
      responseRaw: '{}',
      response: { status: CleverTapApiResponseStatusEnum.SUCCESS, processed: 1, unprocessed: [] },
      responseTime: 80,
    }));

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-2',
      eventName: 'View',
      eventData: { page: 'home' },
    };

    await CleverTapEventService.uploadEvent({ payload });

    assert.equal(validateCreateSpy.calls.length, 0);
    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.novioCode, '');
    assert.isUndefined(metric.idempotencyKey);
    assert.equal(metric.status, 'success');

    callSpy.restore();
  });

  test('should store FAILED DB entry with meta.attemptedList on exception', async ({ assert }) => {
    const testError = new Error('Network Timeout');
    testError.stack = 'Error: Network Timeout\n    at upload:1:1';

    const callSpy = spyOn(UploadEventService.prototype, 'call', async () => {
      throw testError;
    });

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-4',
      eventName: 'Login',
      eventData: { method: 'google' },
    };

    await CleverTapEventService.uploadEvent({
      payload,
      novioCode: 'NOVIO123',
      eventId: 'evt-err',
      idempotencyKey: 'idem-err',
      timestamp: 1720252800000,
    });

    assert.equal(validateCreateSpy.calls.length, 1);
    const call = validateCreateSpy.calls[0][0] as Record<string, unknown>;

    assert.equal(call.eventId, 'evt-err');
    assert.equal(call.idempotencyKey, 'idem-err');
    assert.equal(call.novioCode, 'NOVIO123');
    assert.equal(call.timestamp, 1720252800000);
    assert.equal(call.type, NotificationTypeEnum.EVENT);
    assert.equal(call.channel, NotificationChannelEnum.CLEVER_TAP);
    assert.deepEqual(call.request, payload);
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.isString(call.errorDetails);
    assert.equal(call.version, 1);
    assert.equal(call.retryCount, 0);

    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 1);
    assert.equal(meta.attemptedList[0].retryCount, 0);
    assert.isString(meta.attemptedList[0].error.message);
    assert.equal(meta.attemptedList[0].error.stack, testError.stack);

    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.code, MonitoringCode.CLEVERTAP_UPLOAD_EVENT);
    assert.equal(metric.novioCode, 'NOVIO123');
    assert.equal(metric.idempotencyKey, 'idem-err');
    assert.equal(metric.status, 'error');
    assert.equal(metric.responseTime, 0);
    assert.deepEqual(metric.error, testError);

    callSpy.restore();
  });

  test('should use notificationRequest as request in DB entry on exception', async ({ assert }) => {
    const testError = new Error('Timeout');
    const callSpy = spyOn(UploadEventService.prototype, 'call', async () => {
      throw testError;
    });

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-5',
      eventName: 'Login',
      eventData: { method: 'email' },
    };
    const notificationRequest = { channel: 'CLEVER_TAP', fullMessage: true } as unknown as Record<string, unknown>;

    await CleverTapEventService.uploadEvent({ payload, notificationRequest });

    assert.equal(validateCreateSpy.calls.length, 1);
    const call = validateCreateSpy.calls[0][0] as Record<string, unknown>;
    assert.deepEqual(call.request, notificationRequest);

    callSpy.restore();
  });

  test('should accumulate previous attempts in meta.attemptedList when retry metadata present', async ({ assert }) => {
    const testError = new Error('Retry Error');
    const callSpy = spyOn(UploadEventService.prototype, 'call', async () => {
      throw testError;
    });

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first failure', stack: '' },
    };

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-6',
      eventName: 'Login',
      eventData: { method: 'email' },
    };

    await CleverTapEventService.uploadEvent({
      payload,
      retry: {
        retryCount: 1,
        nextRetryAt: DateTime.now().plus({ minutes: 10 }).toMillis(),
        meta: [previousAttempt],
      },
    });

    assert.equal(validateCreateSpy.calls.length, 1);
    const call = validateCreateSpy.calls[0][0] as Record<string, unknown>;
    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };

    assert.equal(meta.attemptedList.length, 2);
    assert.equal(meta.attemptedList[0].retryCount, 0);
    assert.equal(meta.attemptedList[0].error.message, 'first failure');
    assert.equal(meta.attemptedList[1].retryCount, 1);
    assert.equal(call.retryCount, 1);

    callSpy.restore();
  });
});

// ─── uploadProfile ────────────────────────────────────────────────────────────

test.group('CleverTapEventService uploadProfile', (group) => {
  let logMetricSpy: ReturnType<typeof spyOn>;
  let validateCreateSpy: ReturnType<typeof spyOn>;

  group.each.setup(() => {
    logMetricSpy = spyOn(MonitoringService, 'logMetric', async () => {});
    validateCreateSpy = spyOn(NotificationLog, 'validateCreate', mockValidateCreate);
  });

  group.each.teardown(() => {
    logMetricSpy.restore();
    validateCreateSpy.restore();
  });

  test('should upload profile successfully and log success metric without DB entry', async ({ assert }) => {
    const callSpy = spyOn(UploadProfileService.prototype, 'call', async (data) => ({
      requestRaw: JSON.stringify(data),
      responseRaw: '{}',
      response: { status: CleverTapApiResponseStatusEnum.SUCCESS, processed: 1, unprocessed: [] },
      responseTime: 180,
    }));

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-profile-1',
      profileData: { email: 'user@test.com' },
    };

    await CleverTapEventService.uploadProfile({
      payload,
      novioCode: 'NOVIO456',
      eventId: 'prof-001',
      idempotencyKey: 'idem-prof-001',
      timestamp: 1720252800000,
    });

    assert.equal(callSpy.calls.length, 1);
    assert.deepEqual(callSpy.calls[0][0], { ...payload, timestamp: payload.timestamp / 1000 });
    assert.equal(validateCreateSpy.calls.length, 0);

    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.code, MonitoringCode.CLEVERTAP_UPLOAD_PROFILE);
    assert.equal(metric.status, 'success');
    assert.equal(metric.novioCode, 'NOVIO456');
    assert.equal(metric.idempotencyKey, 'idem-prof-001');

    callSpy.restore();
  });

  test('should upload profile successfully with default parameters', async ({ assert }) => {
    const callSpy = spyOn(UploadProfileService.prototype, 'call', async () => ({
      requestRaw: '{}',
      responseRaw: '{}',
      response: { status: CleverTapApiResponseStatusEnum.SUCCESS, processed: 1, unprocessed: [] },
      responseTime: 90,
    }));

    await CleverTapEventService.uploadProfile({
      payload: {
        timestamp: 1720252800000,
        identity: 'user-profile-2',
        profileData: { name: 'John' },
      },
    });

    assert.equal(validateCreateSpy.calls.length, 0);
    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.novioCode, '');
    assert.equal(metric.status, 'success');

    callSpy.restore();
  });

  test('should store FAILED DB entry when CleverTap profile API returns FAIL status', async ({ assert }) => {
    const failResponse = {
      status: CleverTapApiResponseStatusEnum.FAIL,
      processed: 0,
      unprocessed: [],
    };

    const callSpy = spyOn(UploadProfileService.prototype, 'call', async () => ({
      requestRaw: '{}',
      responseRaw: JSON.stringify(failResponse),
      response: failResponse,
      responseTime: 250,
    }));

    await CleverTapEventService.uploadProfile({
      payload: {
        timestamp: 1720252800000,
        identity: 'user-profile-3',
        profileData: { name: 'Alice' },
      },
      novioCode: 'NOVIO456',
    });

    assert.equal(validateCreateSpy.calls.length, 1);
    const call = validateCreateSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.equal(call.channel, NotificationChannelEnum.CLEVER_TAP);
    assert.equal(call.type, NotificationTypeEnum.PROFILE);
    assert.isString(call.errorDetails);

    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.code, MonitoringCode.CLEVERTAP_UPLOAD_PROFILE);
    assert.equal(metric.status, 'error');

    callSpy.restore();
  });

  test('should store FAILED DB entry with meta.attemptedList on profile exception', async ({ assert }) => {
    const testError = new Error('Profile Upload Failed');
    testError.stack = 'Error: Profile Upload Failed\n    at profile:1:1';

    const callSpy = spyOn(UploadProfileService.prototype, 'call', async () => {
      throw testError;
    });

    const payload = {
      timestamp: 1720252800000,
      identity: 'user-profile-4',
      profileData: { name: 'Jane' },
    };

    await CleverTapEventService.uploadProfile({
      payload,
      novioCode: 'NOVIO456',
      eventId: 'prof-err',
      idempotencyKey: 'idem-prof-err',
      timestamp: 1720252800000,
    });

    assert.equal(validateCreateSpy.calls.length, 1);
    const call = validateCreateSpy.calls[0][0] as Record<string, unknown>;

    assert.equal(call.type, NotificationTypeEnum.PROFILE);
    assert.equal(call.channel, NotificationChannelEnum.CLEVER_TAP);
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.equal(call.eventId, 'prof-err');
    assert.isString(call.errorDetails);

    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 1);
    assert.equal(meta.attemptedList[0].error.stack, testError.stack);

    assert.equal(logMetricSpy.calls.length, 1);
    const metric = logMetricSpy.calls[0][0] as Record<string, unknown>;
    assert.equal(metric.code, MonitoringCode.CLEVERTAP_UPLOAD_PROFILE);
    assert.equal(metric.status, 'error');
    assert.deepEqual(metric.error, testError);

    callSpy.restore();
  });

  test('should accumulate previous profile attempts in meta.attemptedList', async ({ assert }) => {
    const testError = new Error('Retry Profile Error');
    const callSpy = spyOn(UploadProfileService.prototype, 'call', async () => {
      throw testError;
    });

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'initial profile failure', stack: '' },
    };

    await CleverTapEventService.uploadProfile({
      payload: {
        timestamp: 1720252800000,
        identity: 'user-profile-5',
        profileData: { name: 'Bob' },
      },
      retry: {
        retryCount: 1,
        nextRetryAt: DateTime.now().plus({ minutes: 10 }).toMillis(),
        meta: [previousAttempt],
      },
    });

    const call = validateCreateSpy.calls[0][0] as Record<string, unknown>;
    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 2);
    assert.equal(meta.attemptedList[0].error.message, 'initial profile failure');
    assert.equal(meta.attemptedList[1].retryCount, 1);

    callSpy.restore();
  });
});
