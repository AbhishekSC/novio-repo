import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import env from '#start/env';
import SmsNotificationService, { type SmsRequestPayload } from '#libraries/sms/index';
import { SmsProvider, type SmsProviderResult } from '#libraries/sms/base';
import NotificationLog from '#models/notification_log';
import SmsTemplate from '#models/sms_template';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { CustomerSmsTemplateEnum } from '#contracts/enums/sms_template';
import { type NotificationAttemptEntry } from '#types/core';

const basePayload: SmsRequestPayload = {
  to: '9876543210',
  template: CustomerSmsTemplateEnum.CUSTOMER_APP_CC_AUTO_LOGIN,
  type: 'OTP',
  params: { otp: '123456', hashCode: 'ABC' },
};

test.group('SMS Notification Service', (group): void => {
  const originalSend = SmsProvider.prototype.send;
  const originalValidateCreate = NotificationLog.validateCreate;
  const originalLogMetric = MonitoringService.logMetric;
  const originalTemplateFindOne = SmsTemplate.findOne;
  const originalEnvGet = env.get;

  let validateCreateCalls: Array<Record<string, unknown>> = [];
  let logMetricCalls: MetricType[] = [];
  let sentOptions: Array<Record<string, unknown>> = [];
  let envOverrides: Record<string, unknown> = {};
  let mockTemplate: Partial<SmsTemplate> | null = {
    name: CustomerSmsTemplateEnum.CUSTOMER_APP_CC_AUTO_LOGIN,
    dltTemplateId: 'DLT_123',
    text: 'Your OTP is {{ otp }}',
    isActive: true,
  };

  let mockSend = async (): Promise<SmsProviderResult> => ({
    response: { status: 'sent' },
    responseTime: 42,
    isFailed: false,
  });

  group.setup((): void => {
    SmsProvider.prototype.send = async function (options): Promise<SmsProviderResult> {
      sentOptions.push(options as Record<string, unknown>);
      return mockSend();
    };
    env.get = ((key: string, fallback?: unknown): unknown =>
      key in envOverrides
        ? envOverrides[key]
        : (originalEnvGet as (k: string, f?: unknown) => unknown).call(env, key, fallback)) as typeof env.get;
    NotificationLog.validateCreate = (async (values: Record<string, unknown>): Promise<NotificationLog> => {
      validateCreateCalls.push(values);
      return {} as unknown as NotificationLog;
    }) as typeof NotificationLog.validateCreate;
    MonitoringService.logMetric = async (metric: MetricType): Promise<void> => {
      logMetricCalls.push(metric);
    };
    SmsTemplate.findOne = (async () => mockTemplate) as typeof SmsTemplate.findOne;
  });

  group.teardown((): void => {
    SmsProvider.prototype.send = originalSend;
    NotificationLog.validateCreate = originalValidateCreate;
    MonitoringService.logMetric = originalLogMetric;
    SmsTemplate.findOne = originalTemplateFindOne;
    env.get = originalEnvGet;
  });

  group.each.setup((): void => {
    validateCreateCalls = [];
    logMetricCalls = [];
    sentOptions = [];
    envOverrides = {};
    mockTemplate = {
      name: CustomerSmsTemplateEnum.CUSTOMER_APP_CC_AUTO_LOGIN,
      dltTemplateId: 'DLT_123',
      text: 'Your OTP is {{ otp }}',
      isActive: true,
    };
    mockSend = async (): Promise<SmsProviderResult> => ({
      response: { status: 'sent' },
      responseTime: 42,
      isFailed: false,
    });
  });

  test('renders the template and sends successfully without a DB entry', async ({ assert }): Promise<void> => {
    await SmsNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_1',
      idempotencyKey: 'IDEM_1',
    });

    assert.equal(sentOptions.length, 1);
    assert.equal(sentOptions[0].text, 'Your OTP is 123456');
    assert.equal(sentOptions[0].dltTemplateId, 'DLT_123');
    assert.equal(validateCreateCalls.length, 0);
    assert.equal(logMetricCalls[0].code, MonitoringCode.SMS_SEND);
    assert.equal(logMetricCalls[0].status, 'success');
  });

  test('stores a FAILED DB entry when the template is not found', async ({ assert }): Promise<void> => {
    mockTemplate = null;

    await SmsNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_2',
    });

    assert.equal(sentOptions.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Invalid Template');
  });

  test('stores a FAILED DB entry when the template is inactive', async ({ assert }): Promise<void> => {
    mockTemplate = {
      name: CustomerSmsTemplateEnum.CUSTOMER_APP_CC_AUTO_LOGIN,
      dltTemplateId: 'x',
      text: 'x',
      isActive: false,
    };

    await SmsNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_3',
    });

    assert.equal(sentOptions.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Inactive Template');
  });

  test('blocks the send when the mobile is not in the allow list (non-prod)', async ({ assert }): Promise<void> => {
    envOverrides = { CHECK_SMS_ALLOW_LIST: true, SMS_ALLOW_LIST: '9999999999' };

    await SmsNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_4',
    });

    assert.equal(sentOptions.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Mobile not in allow list');
  });

  test('stores a FAILED DB entry when the provider reports failure', async ({ assert }): Promise<void> => {
    mockSend = async (): Promise<SmsProviderResult> => ({
      response: { type: 'error', message: 'invalid number' },
      responseTime: 30,
      isFailed: true,
    });

    await SmsNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_5',
      eventId: 'EVT_5',
      notificationRequest: {
        channel: NotificationChannelEnum.SMS,
        payload: basePayload,
      },
    });

    assert.equal(validateCreateCalls.length, 1);
    assert.equal(validateCreateCalls[0].channel, NotificationChannelEnum.SMS);
    assert.equal(validateCreateCalls[0].type, NotificationTypeEnum.SMS);
    assert.equal(validateCreateCalls[0].status, NotificationStatusEnum.FAILED);
    assert.equal(logMetricCalls[0].status, 'error');
  });

  test('accumulates previous attempts in meta.attemptedList on retry', async ({ assert }): Promise<void> => {
    mockSend = async (): Promise<SmsProviderResult> => {
      throw new Error('still failing');
    };

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first failure', stack: '' },
    };

    await SmsNotificationService.send({
      payload: basePayload,
      retry: {
        retryCount: 1,
        nextRetryAt: DateTime.now().plus({ minutes: 10 }).toMillis(),
        meta: [previousAttempt],
      },
    });

    const meta = validateCreateCalls[0].meta as {
      attemptedList: NotificationAttemptEntry[];
    };
    assert.equal(meta.attemptedList.length, 2);
    assert.equal(validateCreateCalls[0].retryCount, 1);
  });
});
