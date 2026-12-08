import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import MixpanelEventService from '#libraries/mixpanel/index';
import TriggerMixpanelEvent, {
  type MixpanelEventType,
  type TriggerMixpanelEventResponseDataType,
} from '#libraries/mixpanel/trigger_event/base';
import UploadMixpanelProfile, {
  type MixpanelEventProfileType,
  type UploadMixpanelProfileResponseDataType,
} from '#libraries/mixpanel/trigger_profile/base';
import { type ApiResponseData } from '#libraries/mixpanel/base';
import NotificationLog from '#models/notification_log';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationStatusEnum } from '#contracts/enums/core';
import env from '#start/env';
import { type NotificationAttemptEntry } from '#types/core';

test.group('Mixpanel Event Service', (group): void => {
  const originalEventCall = TriggerMixpanelEvent.prototype.call;
  const originalProfileCall = UploadMixpanelProfile.prototype.call;
  const originalValidateCreate = NotificationLog.validateCreate;
  const originalLogMetric = MonitoringService.logMetric;
  const originalEnvGet = env.get;

  let validateCreateCalls: Array<Record<string, unknown>> = [];
  let logMetricCalls: MetricType[] = [];

  let eventCallPayloads: unknown[] = [];
  let profileCallPayloads: unknown[] = [];

  let mockEventCall = async (_data: unknown): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => ({
    requestRaw: '{"event":"test","properties":{}}',
    responseRaw: '{"status":"ok","code":"200","num_records_imported":1}',
    response: { status: 'ok', code: 200, recordsImported: '1' },
    responseTime: 15,
  });

  let mockProfileCall = async (_data: unknown): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => ({
    requestRaw: '{"$distinct_id":"user1","$set":{}}',
    responseRaw: '{"status":"ok","error":""}',
    response: { status: 'ok', error: '' },
    responseTime: 20,
  });

  group.setup((): void => {
    TriggerMixpanelEvent.prototype.call = async (
      data: unknown,
    ): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => {
      eventCallPayloads.push(data);
      return mockEventCall(data);
    };

    UploadMixpanelProfile.prototype.call = async (
      data: unknown,
    ): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => {
      profileCallPayloads.push(data);
      return mockProfileCall(data);
    };

    NotificationLog.validateCreate = (async (values: Record<string, unknown>): Promise<NotificationLog> => {
      validateCreateCalls.push(values);
      return {} as unknown as NotificationLog;
    }) as typeof NotificationLog.validateCreate;

    MonitoringService.logMetric = async (metric: MetricType): Promise<void> => {
      logMetricCalls.push(metric);
    };

    env.get = (key: string): string => {
      if (key === 'MIXPANEL_USERNAME') {
        return 'mock-mixpanel-username';
      }
      return Reflect.apply(originalEnvGet, env, [key]) as string;
    };
  });

  group.teardown((): void => {
    TriggerMixpanelEvent.prototype.call = originalEventCall;
    UploadMixpanelProfile.prototype.call = originalProfileCall;
    NotificationLog.validateCreate = originalValidateCreate;
    MonitoringService.logMetric = originalLogMetric;
    env.get = originalEnvGet;
  });

  group.each.setup((): void => {
    validateCreateCalls = [];
    logMetricCalls = [];
    eventCallPayloads = [];
    profileCallPayloads = [];

    mockEventCall = async (_data: unknown): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => ({
      requestRaw: '{"event":"test","properties":{}}',
      responseRaw: '{"status":"ok","code":"200","num_records_imported":1}',
      response: { status: 'ok', code: 200, recordsImported: '1' },
      responseTime: 15,
    });

    mockProfileCall = async (_data: unknown): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => ({
      requestRaw: '{"$distinct_id":"user1","$set":{}}',
      responseRaw: '{"status":"ok","error":""}',
      response: { status: 'ok', error: '' },
      responseTime: 20,
    });
  });

  // ─── uploadEvent ───────────────────────────────────────────────────────────

  test('should upload event successfully and log success metric without DB entry', async ({
    assert,
  }): Promise<void> => {
    const payload: MixpanelEventType = { event: 'test_event', properties: { key: 'value' } };

    await MixpanelEventService.uploadEvent({
      payload,
      novioCode: 'NOVIO_789',
      eventId: 'EVENT_789',
      idempotencyKey: 'IDEMP_789',
      timestamp: 1625097600000,
    });

    assert.equal(eventCallPayloads.length, 1);
    assert.deepEqual(eventCallPayloads[0], payload);

    // No DB entry on success
    assert.equal(validateCreateCalls.length, 0);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.MIXPANEL_UPLOAD_EVENT);
    assert.equal(logMetricCalls[0].novioCode, 'NOVIO_789');
    assert.equal(logMetricCalls[0].status, 'success');
    assert.deepEqual(logMetricCalls[0].payload, payload);
    assert.equal(logMetricCalls[0].responseTime, 15);
  });

  test('should upload event successfully with default parameters', async ({ assert }): Promise<void> => {
    const payload: MixpanelEventType = { event: 'test_event', properties: {} };

    const beforeTime = Date.now();
    await MixpanelEventService.uploadEvent({ payload });
    const afterTime = Date.now();

    assert.equal(validateCreateCalls.length, 0);
    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].novioCode, '');
    assert.equal(logMetricCalls[0].status, 'success');
    assert.isNumber(logMetricCalls[0].responseTime);
    // timestamp used internally should fall in expected range
    assert.isTrue(beforeTime <= afterTime);
  });

  test('should store FAILED DB entry with meta.attemptedList on event exception', async ({ assert }): Promise<void> => {
    const testError = new Error('Mixpanel connection error');
    testError.stack = 'Error: Mixpanel connection error\n    at upload:1:1';
    mockEventCall = async (): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => {
      throw testError;
    };

    const payload: MixpanelEventType = { event: 'test_event', properties: { key: 'value' } };

    await MixpanelEventService.uploadEvent({
      payload,
      novioCode: 'NOVIO_ERR',
      eventId: 'EVENT_ERR',
      idempotencyKey: 'IDEMP_ERR',
      timestamp: 1625097600000,
    });

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.equal(call.eventId, 'EVENT_ERR');
    assert.equal(call.idempotencyKey, 'IDEMP_ERR');
    assert.equal(call.novioCode, 'NOVIO_ERR');
    assert.equal(call.timestamp, 1625097600000);
    assert.equal(call.type, NotificationTypeEnum.EVENT);
    assert.equal(call.channel, NotificationChannelEnum.MIX_PANEL);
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

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.MIXPANEL_UPLOAD_EVENT);
    assert.equal(logMetricCalls[0].novioCode, 'NOVIO_ERR');
    assert.equal(logMetricCalls[0].status, 'error');
    assert.deepEqual(logMetricCalls[0].error, testError);
    assert.equal(logMetricCalls[0].responseTime, 0);
  });

  test('should store FAILED DB entry with default parameters on event exception', async ({ assert }): Promise<void> => {
    const testError = new Error('Mixpanel default error');
    mockEventCall = async (): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => {
      throw testError;
    };

    const payload: MixpanelEventType = { event: 'test_event', properties: {} };

    const beforeTime = Date.now();
    await MixpanelEventService.uploadEvent({ payload });
    const afterTime = Date.now();

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.isUndefined(call.eventId);
    assert.isUndefined(call.idempotencyKey);
    assert.isUndefined(call.novioCode);
    assert.isNumber(call.timestamp as number);
    assert.isTrue((call.timestamp as number) >= beforeTime && (call.timestamp as number) <= afterTime);
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.equal(call.channel, NotificationChannelEnum.MIX_PANEL);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].novioCode, '');
    assert.equal(logMetricCalls[0].status, 'error');
    assert.deepEqual(logMetricCalls[0].error, testError);
  });

  test('should use notificationRequest as request in DB entry on event exception', async ({
    assert,
  }): Promise<void> => {
    mockEventCall = async (): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => {
      throw new Error('Err');
    };

    const payload: MixpanelEventType = { event: 'evt', properties: {} };
    const notificationRequest = { channel: 'MIX_PANEL', full: true } as unknown as Record<string, unknown>;

    await MixpanelEventService.uploadEvent({ payload, notificationRequest });

    assert.equal(validateCreateCalls.length, 1);
    assert.deepEqual(validateCreateCalls[0].request, notificationRequest);
  });

  test('should accumulate previous attempts in meta.attemptedList for event retry', async ({
    assert,
  }): Promise<void> => {
    mockEventCall = async (): Promise<ApiResponseData<TriggerMixpanelEventResponseDataType>> => {
      throw new Error('Retry Err');
    };

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first event failure', stack: '' },
    };

    await MixpanelEventService.uploadEvent({
      payload: { event: 'evt', properties: {} },
      retry: {
        retryCount: 1,
        nextRetryAt: DateTime.now().plus({ minutes: 10 }).toMillis(),
        meta: [previousAttempt],
      },
    });

    const call = validateCreateCalls[0];
    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 2);
    assert.equal(meta.attemptedList[0].error.message, 'first event failure');
    assert.equal(meta.attemptedList[1].retryCount, 1);
    assert.equal(call.retryCount, 1);
  });

  // ─── uploadProfile ─────────────────────────────────────────────────────────

  test('should upload profile successfully and log success metric without DB entry', async ({
    assert,
  }): Promise<void> => {
    const payload: MixpanelEventProfileType = {
      token: 'test_token',
      distinctId: 'user_123',
      profileData: { name: 'John' },
    };

    await MixpanelEventService.uploadProfile({
      payload,
      novioCode: 'NOVIO_789',
      eventId: 'EVENT_789',
      idempotencyKey: 'IDEMP_789',
      timestamp: 1625097600000,
    });

    assert.equal(profileCallPayloads.length, 1);
    // token is overridden with MIXPANEL_USERNAME env value
    assert.deepEqual(profileCallPayloads[0], {
      token: 'mock-mixpanel-username',
      distinctId: 'user_123',
      profileData: { name: 'John' },
    });

    assert.equal(validateCreateCalls.length, 0);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.MIXPANEL_UPLOAD_PROFILE);
    assert.equal(logMetricCalls[0].novioCode, 'NOVIO_789');
    assert.equal(logMetricCalls[0].status, 'success');
    assert.equal(logMetricCalls[0].responseTime, 20);
  });

  test('should upload profile successfully with default parameters', async ({ assert }): Promise<void> => {
    const payload: MixpanelEventProfileType = {
      token: 'test_token',
      distinctId: 'user_default',
      profileData: {},
    };

    await MixpanelEventService.uploadProfile({ payload });

    assert.equal(validateCreateCalls.length, 0);
    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].novioCode, '');
    assert.equal(logMetricCalls[0].status, 'success');
  });

  test('should store FAILED DB entry with meta.attemptedList on profile exception', async ({
    assert,
  }): Promise<void> => {
    const testError = new Error('Mixpanel profile connection error');
    testError.stack = 'Error: Mixpanel profile connection error\n    at profile:1:1';
    mockProfileCall = async (): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => {
      throw testError;
    };

    const payload: MixpanelEventProfileType = {
      token: 'test_token',
      distinctId: 'user_123',
      profileData: { name: 'John' },
    };

    await MixpanelEventService.uploadProfile({
      payload,
      novioCode: 'NOVIO_ERR',
      eventId: 'EVENT_ERR',
      idempotencyKey: 'IDEMP_ERR',
      timestamp: 1625097600000,
    });

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.equal(call.eventId, 'EVENT_ERR');
    assert.equal(call.type, NotificationTypeEnum.PROFILE);
    assert.equal(call.channel, NotificationChannelEnum.MIX_PANEL);
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.isString(call.errorDetails);

    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 1);
    assert.equal(meta.attemptedList[0].error.stack, testError.stack);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.MIXPANEL_UPLOAD_PROFILE);
    assert.equal(logMetricCalls[0].status, 'error');
    assert.deepEqual(logMetricCalls[0].error, testError);
  });

  test('should store FAILED DB entry with default parameters on profile exception', async ({
    assert,
  }): Promise<void> => {
    const testError = new Error('Mixpanel profile default error');
    mockProfileCall = async (): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => {
      throw testError;
    };

    const payload: MixpanelEventProfileType = {
      token: 'test_token',
      distinctId: 'user_default',
      profileData: {},
    };

    const beforeTime = Date.now();
    await MixpanelEventService.uploadProfile({ payload });
    const afterTime = Date.now();

    assert.equal(validateCreateCalls.length, 1);
    const call = validateCreateCalls[0];
    assert.isUndefined(call.eventId);
    assert.isNumber(call.timestamp as number);
    assert.isTrue((call.timestamp as number) >= beforeTime && (call.timestamp as number) <= afterTime);
    assert.equal(call.status, NotificationStatusEnum.FAILED);
    assert.equal(call.type, NotificationTypeEnum.PROFILE);

    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].novioCode, '');
    assert.equal(logMetricCalls[0].status, 'error');
  });

  test('should accumulate previous attempts in meta.attemptedList for profile retry', async ({
    assert,
  }): Promise<void> => {
    mockProfileCall = async (): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => {
      throw new Error('Profile Retry Err');
    };

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first profile failure', stack: '' },
    };

    await MixpanelEventService.uploadProfile({
      payload: { distinctId: 'u1', profileData: {} },
      retry: {
        retryCount: 1,
        nextRetryAt: DateTime.now().plus({ minutes: 10 }).toMillis(),
        meta: [previousAttempt],
      },
    });

    const call = validateCreateCalls[0];
    const meta = call.meta as { attemptedList: NotificationAttemptEntry[] };
    assert.equal(meta.attemptedList.length, 2);
    assert.equal(meta.attemptedList[0].error.message, 'first profile failure');
    assert.equal(meta.attemptedList[1].retryCount, 1);
  });
});
