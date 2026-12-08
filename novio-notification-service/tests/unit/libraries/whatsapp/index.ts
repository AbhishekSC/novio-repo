import { test } from '@japa/runner';
import { DateTime } from 'luxon';
import WhatsappNotificationService, { type WhatsappRequestPayload } from '#libraries/whatsapp/index';
import { WhatsappProvider, type WhatsappProviderResult } from '#libraries/whatsapp/base';
import NotificationLog from '#models/notification_log';
import WhatsappTemplate from '#models/whatsapp_template';
import WhatsappOptinLog from '#models/whatsapp_optin_log';
import MonitoringService, { type MetricType } from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { WhatsappTemplateEnum } from '#contracts/enums/whatsapp_template';
import { type NotificationAttemptEntry } from '#types/core';

const basePayload: WhatsappRequestPayload = {
  to: '9876543210',
  template: WhatsappTemplateEnum.DUMMY,
  languageCode: 'en',
  params: { parameterValues: ['Ravi', 'NX12345'], name: 'Ravi' },
};

test.group('WhatsApp Notification Service', (group): void => {
  const originalSend = WhatsappProvider.prototype.send;
  const originalValidateCreate = NotificationLog.validateCreate;
  const originalLogMetric = MonitoringService.logMetric;
  const originalTemplateFindOne = WhatsappTemplate.findOne;
  const originalOptinFindOne = WhatsappOptinLog.findOne;

  let validateCreateCalls: Array<Record<string, unknown>> = [];
  let logMetricCalls: MetricType[] = [];
  let sentOptions: unknown[] = [];

  let mockSend = async (): Promise<WhatsappProviderResult> => ({
    response: { code: 200 },
    responseTime: 55,
    isFailed: false,
  });
  let mockTemplate: Partial<WhatsappTemplate> | null = {
    name: WhatsappTemplateEnum.DUMMY,
    templateId: 'DUMMY',
    text: 'Hi {{ name }}',
    isActive: true,
  };
  let mockOptin: Partial<WhatsappOptinLog> | null = { optedIn: true };

  group.setup((): void => {
    WhatsappProvider.prototype.send = async function (options: unknown): Promise<WhatsappProviderResult> {
      sentOptions.push(options);
      return mockSend();
    };
    NotificationLog.validateCreate = (async (values: Record<string, unknown>): Promise<NotificationLog> => {
      validateCreateCalls.push(values);
      return {} as unknown as NotificationLog;
    }) as typeof NotificationLog.validateCreate;
    MonitoringService.logMetric = async (metric: MetricType): Promise<void> => {
      logMetricCalls.push(metric);
    };
    WhatsappTemplate.findOne = (async () => mockTemplate) as typeof WhatsappTemplate.findOne;
    WhatsappOptinLog.findOne = (async () => mockOptin) as typeof WhatsappOptinLog.findOne;
  });

  group.teardown((): void => {
    WhatsappProvider.prototype.send = originalSend;
    NotificationLog.validateCreate = originalValidateCreate;
    MonitoringService.logMetric = originalLogMetric;
    WhatsappTemplate.findOne = originalTemplateFindOne;
    WhatsappOptinLog.findOne = originalOptinFindOne;
  });

  group.each.setup((): void => {
    validateCreateCalls = [];
    logMetricCalls = [];
    sentOptions = [];
    mockSend = async (): Promise<WhatsappProviderResult> => ({
      response: { code: 200 },
      responseTime: 55,
      isFailed: false,
    });
    mockTemplate = {
      name: WhatsappTemplateEnum.DUMMY,
      templateId: 'DUMMY',
      text: 'Hi {{ name }}',
      isActive: true,
    };
    mockOptin = { optedIn: true };
  });

  test('sends successfully and logs a success metric without a DB entry', async ({ assert }): Promise<void> => {
    await WhatsappNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_1',
      idempotencyKey: 'IDEM_1',
    });

    assert.equal(validateCreateCalls.length, 0);
    assert.equal(logMetricCalls.length, 1);
    assert.equal(logMetricCalls[0].code, MonitoringCode.WHATSAPP_SEND);
    assert.equal(logMetricCalls[0].status, 'success');
    assert.deepEqual((sentOptions[0] as { parameterValues: unknown }).parameterValues, ['Ravi', 'NX12345']);
  });

  test('stores a FAILED DB entry when the template is not found', async ({ assert }): Promise<void> => {
    mockTemplate = null;

    await WhatsappNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_2',
    });

    assert.equal(sentOptions.length, 0);
    assert.equal(validateCreateCalls[0].status, NotificationStatusEnum.FAILED);
    assert.equal(validateCreateCalls[0].errorDetails, 'Invalid Template');
  });

  test('stores a FAILED DB entry when the template is inactive', async ({ assert }): Promise<void> => {
    mockTemplate = {
      name: WhatsappTemplateEnum.DUMMY,
      templateId: 'DUMMY',
      text: 'Hi',
      isActive: false,
    };

    await WhatsappNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_3',
    });

    assert.equal(sentOptions.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Inactive Template');
  });

  test('stores a FAILED DB entry when the mobile is not opted in', async ({ assert }): Promise<void> => {
    mockOptin = null;

    await WhatsappNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_4',
    });

    assert.equal(sentOptions.length, 0);
    assert.equal(validateCreateCalls[0].errorDetails, 'Mobile Not in Optin');
  });

  test('stores a FAILED DB entry when the provider reports failure', async ({ assert }): Promise<void> => {
    mockSend = async (): Promise<WhatsappProviderResult> => ({
      response: { code: 400, error: 'template not found' },
      responseTime: 20,
      isFailed: true,
    });

    await WhatsappNotificationService.send({
      payload: basePayload,
      novioCode: 'NOVIO_5',
      eventId: 'EVT_5',
      notificationRequest: {
        channel: NotificationChannelEnum.WHATSAPP,
        payload: basePayload,
      },
    });

    assert.equal(validateCreateCalls.length, 1);
    assert.equal(validateCreateCalls[0].channel, NotificationChannelEnum.WHATSAPP);
    assert.equal(validateCreateCalls[0].type, NotificationTypeEnum.WHATSAPP);
    assert.equal(validateCreateCalls[0].status, NotificationStatusEnum.FAILED);
    assert.equal(logMetricCalls[0].status, 'error');
  });

  test('stores a FAILED DB entry with retry accumulation when the provider throws', async ({
    assert,
  }): Promise<void> => {
    mockSend = async (): Promise<WhatsappProviderResult> => {
      throw new Error('timeout');
    };

    const previousAttempt: NotificationAttemptEntry = {
      retryCount: 0,
      nextRetryAt: DateTime.now().minus({ minutes: 5 }),
      error: { message: 'first failure', stack: '' },
    };

    await WhatsappNotificationService.send({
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
