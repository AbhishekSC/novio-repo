import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import FirebaseNotificationService, { type FirebaseRequestPayload } from '#libraries/firebase/index';
import Firebase from '#libraries/firebase/base';
import NotificationLog from '#models/notification_log';
import CustomerDeviceDetail from '#models/customer_device_detail';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { type NotificationAttemptEntry } from '#types/core';

test.group('Firebase Notification Service', (group): void => {
  const originalGetInstance = Firebase.getInstance;
  const originalFindOne = CustomerDeviceDetail.findOne;
  const originalValidateCreate = NotificationLog.validateCreate;
  const originalLogMetric = MonitoringService.logMetric;

  let validateCreateCalls: Array<Record<string, unknown>> = [];
  let logMetricCalls: MetricType[] = [];
  let mockDeviceToken: string | null = 'mock-device-token';

  let mockSend = async (_payload: unknown): Promise<string> => 'mock-message-id';

  group.setup((): void => {
    const mockFirebaseInstance = {
      messaging: () => ({ send: (p: unknown): Promise<string> => mockSend(p) }),
    } as unknown as Firebase;

    Firebase.getInstance = (): Firebase => mockFirebaseInstance;

    CustomerDeviceDetail.findOne = (async (_values: Record<string, unknown>) => {
      if (mockDeviceToken === null) {
        return null;
      }
      return { token: mockDeviceToken } as unknown as CustomerDeviceDetail;
    }) as typeof CustomerDeviceDetail.findOne;

    NotificationLog.validateCreate = (async (values: Record<string, unknown>): Promise<NotificationLog> => {
      validateCreateCalls.push(values);
      return {} as unknown as NotificationLog;
    }) as typeof NotificationLog.validateCreate;

    MonitoringService.logMetric = async (metric: MetricType): Promise<void> => {
      logMetricCalls.push(metric);
    };
  });

  group.teardown((): void => {
    Firebase.getInstance = originalGetInstance;
    CustomerDeviceDetail.findOne = originalFindOne;
    NotificationLog.validateCreate = originalValidateCreate;
    MonitoringService.logMetric = originalLogMetric;
  });

  group.each.setup((): void => {
    validateCreateCalls = [];
    logMetricCalls = [];
    mockDeviceToken = 'mock-device-token';
    mockSend = async (_payload: unknown): Promise<string> => 'mock-message-id';
  });

  // ─── Success paths ─────────────────────────────────────────────────────────

  test('should send notification successfully with all optional parameters', async ({ assert }): Promise<void> => {
    const payload: FirebaseRequestPayload = {
      notification: {
        title: 'Test Title',
        body: 'Test Body',
        imageUrl: 'http://example.com/img.png',
      },
      data: { key: 'value' },
      token: 'original-token',
    };

    const sentPayloads: unknown[] = [];
    mockSend = async (p: unknown): Promise<string> => {
      sentPayloads.push(p);
      return 'mock-message-id';
    };

    await FirebaseNotificationService.sendNotification({
      payload,
      novioCode: 'NOVIO_123',
      eventId: 'EVENT_123',
      idempotencyKey: 'IDEMP_123',
      timestamp: 1625097600000,
    });

    // Device token from CustomerDeviceDetail overwrites the payload token
    assert.equal(sentPayloads.length, 1);
    assert.deepEqual(sentPayloads[0], { ...payload, token: 'mock-device-token' });

    // No DB entry on success
    assert.equal(validateCreateCalls.length, 0);

    // Monitoring metric logged with success
    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.FIREBASE_SEND_NOTIFICATION);
    assert.equal(logMetricCalls[0].novioCode, 'NOVIO_123');
    assert.equal(logMetricCalls[0].status, 'success');
    assert.deepEqual(logMetricCalls[0].payload, payload);
    assert.deepEqual(logMetricCalls[0].response, { response: 'mock-message-id' });
    assert.deepEqual(logMetricCalls[0].error, {});
    assert.isNumber(logMetricCalls[0].responseTime);
  });

  test('should send notification successfully with default parameters', async ({ assert }): Promise<void> => {
    const payload: FirebaseRequestPayload = {
      notification: { title: 'Title', body: 'Body' },
      data: {},
      token: 'original-token',
    };

    await FirebaseNotificationService.sendNotification({ payload });

    assert.equal(validateCreateCalls.length, 0);
    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].novioCode, '');
    assert.equal(logMetricCalls[0].status, 'success');
    assert.isNumber(logMetricCalls[0].responseTime);
  });

  // ─── Failure paths ─────────────────────────────────────────────────────────

  test('should store FAILED DB entry when CustomerDeviceDetail is not found', async ({ assert }): Promise<void> => {
    mockDeviceToken = null;

    const payload: FirebaseRequestPayload = {
      notification: { title: 'Title', body: 'Body' },
      data: {},
      token: 'original-token',
    };

    await FirebaseNotificationService.sendNotification({
      payload,
      novioCode: 'NOVIO_404',
      eventId: 'EVENT_404',
      idempotencyKey: 'IDEMP_404',
      timestamp: 1625097600000,
    });

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.equal(call.eventId, 'EVENT_404');
    assert.equal(call.idempotencyKey, 'IDEMP_404');
    assert.equal(call.novioCode, 'NOVIO_404');
    assert.equal(call.timestamp, 1625097600000);
    assert.equal(call.type, NotificationTypeEnum.FIREBASE);
    assert.equal(call.channel, NotificationChannelEnum.FIREBASE);
    assert.deepEqual(call.request, payload);
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.isString(call.errorDetails);
    assert.equal(call.version, 1);
    assert.equal(call.retryCount, 0);

    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 1);
    assert.equal(meta.attemptedList[0].retryCount, 0);
    assert.isString(meta.attemptedList[0].error.message);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].status, 'error');
    assert.equal(logMetricCalls[0].responseTime, 0);
  });

  test('should store FAILED DB entry when Firebase send throws', async ({ assert }): Promise<void> => {
    const testError = new Error('Firebase network error');
    testError.stack = 'Error: Firebase network error\n    at firebase:1:1';
    mockSend = async (): Promise<string> => {
      throw testError;
    };

    const payload: FirebaseRequestPayload = {
      notification: { title: 'Title', body: 'Body' },
      data: {},
      token: 'original-token',
    };

    await FirebaseNotificationService.sendNotification({
      payload,
      novioCode: 'NOVIO_456',
      eventId: 'EVENT_456',
      idempotencyKey: 'IDEMP_456',
      timestamp: 1625097600000,
    });

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.equal(call.channel, NotificationChannelEnum.FIREBASE);
    assert.equal(call.type, NotificationTypeEnum.FIREBASE);
    assert.deepEqual(call.request, payload);
    assert.isString(call.errorDetails);

    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 1);
    assert.equal(meta.attemptedList[0].error.stack, testError.stack);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.FIREBASE_SEND_NOTIFICATION);
    assert.equal(logMetricCalls[0].novioCode, 'NOVIO_456');
    assert.equal(logMetricCalls[0].status, 'error');
    assert.deepEqual(logMetricCalls[0].error, testError);
    assert.equal(logMetricCalls[0].responseTime, 0);
  });

  test('should store FAILED DB entry with default parameters on send failure', async ({ assert }): Promise<void> => {
    const testError = new Error('Firebase token expired');
    mockSend = async (): Promise<string> => {
      throw testError;
    };

    const payload: FirebaseRequestPayload = {
      notification: { title: 'Title', body: 'Body' },
      data: {},
      token: 'original-token',
    };

    const beforeTime = Date.now();
    await FirebaseNotificationService.sendNotification({ payload });
    const afterTime = Date.now();

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.isUndefined(call.eventId);
    assert.isUndefined(call.idempotencyKey);
    assert.isUndefined(call.novioCode);
    assert.isNumber(call.timestamp as number);
    assert.isTrue((call.timestamp as number) >= beforeTime && (call.timestamp as number) <= afterTime);
    assert.equal(call.status, NotificationStatusEnum.FAILED);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].novioCode, '');
    assert.equal(logMetricCalls[0].status, 'error');
    assert.deepEqual(logMetricCalls[0].error, testError);
  });

  test('should use notificationRequest as request in DB entry on failure', async ({ assert }): Promise<void> => {
    mockDeviceToken = null;

    const payload: FirebaseRequestPayload = {
      notification: { title: 'Title', body: 'Body' },
      data: {},
      token: 'token',
    };
    const notificationRequest = { channel: 'FIREBASE', fullPayload: true } as unknown as Record<string, unknown>;

    await FirebaseNotificationService.sendNotification({ payload, notificationRequest });

    assert.equal(validateCreateCalls.length, 1);
    assert.deepEqual(validateCreateCalls[0].request, notificationRequest);
  });

  test('should accumulate previous attempts in meta.attemptedList when retry metadata present', async ({
    assert,
  }): Promise<void> => {
    mockDeviceToken = null;

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first failure', stack: '' },
    };

    const payload: FirebaseRequestPayload = {
      notification: { title: 'Title', body: 'Body' },
      data: {},
      token: 'token',
    };

    await FirebaseNotificationService.sendNotification({
      payload,
      retry: {
        retryCount: 1,
        nextRetryAt: DateTime.now().plus({ minutes: 10 }).toMillis(),
        meta: [previousAttempt],
      },
    });

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 2);
    assert.equal(meta.attemptedList[0].error.message, 'first failure');
    assert.equal(meta.attemptedList[1].retryCount, 1);
    assert.equal(call.retryCount, 1);
  });
});
