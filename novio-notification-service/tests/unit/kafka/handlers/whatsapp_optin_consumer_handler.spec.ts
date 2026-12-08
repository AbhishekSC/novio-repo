import { test } from '@japa/runner';
import { WhatsappOptinConsumerHandler } from '#kafkaHandler/whatsapp_optin_consumer_handler';
import { WhatsappProvider, type WhatsappProviderResult } from '#libraries/whatsapp/base';
import WhatsappOptinLog from '#models/whatsapp_optin_log';
import MonitoringService, { type MetricType } from '#services/monitoring_service';

test.group('WhatsApp Optin Consumer Handler', (group): void => {
  const originalOptin = WhatsappProvider.prototype.optin;
  const originalFindOne = WhatsappOptinLog.findOne;
  const originalCreate = WhatsappOptinLog.create;
  const originalUpdateOneBy = WhatsappOptinLog.updateOneBy;
  const originalLogMetric = MonitoringService.logMetric;

  let created: Array<Record<string, unknown>> = [];
  let updated: Array<Record<string, unknown>> = [];
  let logMetricCalls: MetricType[] = [];
  let optinCalls: unknown[] = [];

  let mockExisting: Partial<WhatsappOptinLog> | null = null;
  let mockOptin = async (): Promise<WhatsappProviderResult> => ({
    response: { status: 'ok' },
    responseTime: 30,
    isFailed: false,
  });

  group.setup((): void => {
    WhatsappProvider.prototype.optin = async function (options: unknown): Promise<WhatsappProviderResult> {
      optinCalls.push(options);
      return mockOptin();
    };
    WhatsappOptinLog.findOne = (async () => mockExisting) as typeof WhatsappOptinLog.findOne;
    WhatsappOptinLog.create = (async (values: Record<string, unknown>) => {
      created.push(values);
      return values as unknown as WhatsappOptinLog;
    }) as typeof WhatsappOptinLog.create;
    WhatsappOptinLog.updateOneBy = (async (_where: unknown, values: Record<string, unknown>) => {
      updated.push(values);
      return values as unknown as WhatsappOptinLog;
    }) as typeof WhatsappOptinLog.updateOneBy;
    MonitoringService.logMetric = async (metric: MetricType): Promise<void> => {
      logMetricCalls.push(metric);
    };
  });

  group.teardown((): void => {
    WhatsappProvider.prototype.optin = originalOptin;
    WhatsappOptinLog.findOne = originalFindOne;
    WhatsappOptinLog.create = originalCreate;
    WhatsappOptinLog.updateOneBy = originalUpdateOneBy;
    MonitoringService.logMetric = originalLogMetric;
  });

  group.each.setup((): void => {
    created = [];
    updated = [];
    logMetricCalls = [];
    optinCalls = [];
    mockExisting = null;
    mockOptin = async (): Promise<WhatsappProviderResult> => ({
      response: { status: 'ok' },
      responseTime: 30,
      isFailed: false,
    });
  });

  test('registers a new number and writes an opted-in row', async ({ assert }): Promise<void> => {
    await new WhatsappOptinConsumerHandler().process({
      mobile: '9876543210',
      novioCode: 'N1',
    });

    assert.equal(optinCalls.length, 1);
    assert.equal(created.length, 1);
    assert.equal(created[0].mobile, '919876543210');
    assert.equal(created[0].optedIn, true);
    assert.equal(logMetricCalls[0].status, 'success');
  });

  test('is a no-op when the number is already opted in', async ({ assert }): Promise<void> => {
    mockExisting = { id: 'x1', optedIn: true };

    await new WhatsappOptinConsumerHandler().process({ mobile: '9876543210' });

    assert.equal(optinCalls.length, 0);
    assert.equal(created.length, 0);
    assert.equal(updated.length, 0);
  });

  test('stores an error row when the provider rejects the opt-in', async ({ assert }): Promise<void> => {
    mockOptin = async (): Promise<WhatsappProviderResult> => ({
      response: { error: 'bad pin' },
      responseTime: 15,
      isFailed: true,
    });

    await new WhatsappOptinConsumerHandler().process({ mobile: '9876543210' });

    assert.equal(created[0].optedIn, false);
    assert.equal(created[0].error, true);
    assert.equal(logMetricCalls[0].status, 'error');
  });

  test('flips the row off on optout without calling the provider', async ({ assert }): Promise<void> => {
    await new WhatsappOptinConsumerHandler().process({
      mobile: '9876543210',
      action: 'optout',
    });

    assert.equal(optinCalls.length, 0);
    assert.equal(updated[0].optedIn, false);
  });
});
