import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import env from '#start/env';
import EmailNotificationService, { type EmailRequestPayload } from '#libraries/email/index';
import { EmailProvider, type EmailProviderResult } from '#libraries/email/base';
import { emailRenderer } from '#libraries/email/renderer';
import NotificationLog from '#models/notification_log';
import EmailTemplate from '#models/email_template';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { CustomerEmailTemplateEnum } from '#contracts/enums/email_template';
import { type NotificationAttemptEntry } from '#types/core';

const basePayload: EmailRequestPayload = {
  template: CustomerEmailTemplateEnum.DUMMY,
  email: 'user@example.com',
  params: { name: 'Ravi' },
};

test.group('Email Notification Service', (group): void => {
  const originalSend = EmailProvider.prototype.send;
  const originalValidateCreate = NotificationLog.validateCreate;
  const originalLogMetric = MonitoringService.logMetric;
  const originalEnvGet = env.get;
  const originalTemplateFindOne = EmailTemplate.findOne;
  const originalRender = emailRenderer.render;

  let validateCreateCalls: Array<Record<string, unknown>> = [];
  let logMetricCalls: MetricType[] = [];
  let sentPayloads: Parameters<EmailProvider['send']>[0][] = [];
  let envOverrides: Record<string, unknown> = {};
  let mockTemplate: Partial<EmailTemplate> | null = {
    name: CustomerEmailTemplateEnum.DUMMY,
    isActive: true,
  };

  let mockSend = async (): Promise<EmailProviderResult> => ({
    response: {
      messageId: 'abc',
      accepted: ['user@example.com'],
      rejected: [],
    },
    responseTime: 120,
    isFailed: false,
  });

  group.setup((): void => {
    EmailProvider.prototype.send = async function (options): Promise<EmailProviderResult> {
      sentPayloads.push(options);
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
    EmailTemplate.findOne = (async () => mockTemplate) as typeof EmailTemplate.findOne;
    emailRenderer.render = async (): Promise<{
      subject: string;
      html: string;
    }> => ({
      subject: 'Hi Ravi',
      html: '<p>Hi Ravi</p>',
    });
  });

  group.teardown((): void => {
    EmailProvider.prototype.send = originalSend;
    NotificationLog.validateCreate = originalValidateCreate;
    MonitoringService.logMetric = originalLogMetric;
    env.get = originalEnvGet;
    EmailTemplate.findOne = originalTemplateFindOne;
    emailRenderer.render = originalRender;
  });

  group.each.setup((): void => {
    validateCreateCalls = [];
    logMetricCalls = [];
    sentPayloads = [];
    envOverrides = {};
    mockTemplate = { name: CustomerEmailTemplateEnum.DUMMY, isActive: true };
    mockSend = async (): Promise<EmailProviderResult> => ({
      response: {
        messageId: 'abc',
        accepted: ['user@example.com'],
        rejected: [],
      },
      responseTime: 120,
      isFailed: false,
    });
  });

  test('sends successfully and logs a success metric without a DB entry', async ({ assert }): Promise<void> => {
    await EmailNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_1',
      idempotencyKey: 'IDEM_1',
    });

    assert.equal(validateCreateCalls.length, 0);
    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.EMAIL_SEND);
    assert.equal(logMetricCalls[0].status, 'success');
    assert.deepEqual(sentPayloads[0].to, ['user@example.com']);
    assert.equal(sentPayloads[0].subject, 'Hi Ravi');
  });

  test('stores a FAILED DB entry when the template is not found', async ({ assert }): Promise<void> => {
    mockTemplate = null;

    await EmailNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_2',
    });

    assert.equal(sentPayloads.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Invalid Template');
  });

  test('stores a FAILED DB entry when the template is inactive', async ({ assert }): Promise<void> => {
    mockTemplate = { name: CustomerEmailTemplateEnum.DUMMY, isActive: false };

    await EmailNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_3',
    });

    assert.equal(sentPayloads.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Inactive Template');
  });

  test('stores a FAILED DB entry when the provider rejects the recipient', async ({ assert }): Promise<void> => {
    mockSend = async (): Promise<EmailProviderResult> => ({
      response: {
        messageId: 'abc',
        accepted: [],
        rejected: ['user@example.com'],
      },
      responseTime: 60,
      isFailed: true,
    });

    await EmailNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_4',
      notificationRequest: {
        channel: NotificationChannelEnum.EMAIL,
        payload: basePayload,
      },
    });

    assert.equal(validateCreateCalls.length, 1);
    assert.equal(validateCreateCalls[0].channel, NotificationChannelEnum.EMAIL);
    assert.equal(validateCreateCalls[0].type, NotificationTypeEnum.EMAIL);
    assert.equal(validateCreateCalls[0].status, NotificationStatusEnum.FAILED);
    assert.equal(logMetricCalls[0].status, 'error');
  });

  test('stores a FAILED DB entry with retry accumulation when the provider throws', async ({
    assert,
  }): Promise<void> => {
    mockSend = async (): Promise<EmailProviderResult> => {
      throw new Error('smtp connection refused');
    };

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first failure', stack: '' },
    };

    await EmailNotificationService.send({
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

  test('drops recipients not in the allow list and only sends to allowed ones', async ({ assert }): Promise<void> => {
    envOverrides = {
      CHECK_EMAIL_ALLOW_LIST: true,
      EMAIL_ALLOW_LIST: 'qa@novio.in',
    };

    await EmailNotificationService.send({
      payload: {
        ...basePayload,
        email: ['qa@novio.in', 'real.customer@example.com'],
      },
      novioCode: 'NOVIO_5',
    });

    assert.equal(sentPayloads.length, 1);
    assert.deepEqual(sentPayloads[0].to, ['qa@novio.in']);
    assert.equal(logMetricCalls[0].status, 'success');
  });

  test('stores a FAILED DB entry when every recipient is blocked by the allow list', async ({
    assert,
  }): Promise<void> => {
    envOverrides = {
      CHECK_EMAIL_ALLOW_LIST: true,
      EMAIL_ALLOW_LIST: 'qa@novio.in',
    };

    await EmailNotificationService.send({
      payload: { ...basePayload, email: 'real.customer@example.com' },
      novioCode: 'NOVIO_6',
    });

    assert.equal(sentPayloads.length, 0);
    assert.equal(validateCreateCalls.length, 1);
    assert.equal(validateCreateCalls[0].status, NotificationStatusEnum.FAILED);
    assert.equal(logMetricCalls[0].status, 'error');
  });
});
