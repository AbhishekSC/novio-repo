import { test } from '@japa/runner';
import HealthChecksController from '#controllers/health_checks_controller';
import { healthChecks } from '#start/health';
import ServiceUnavailableException from '#exceptions/service_unavailable_exception';
import type { HealthCheckReport } from '@adonisjs/core/types/health';

test.group('HealthChecksController', (group) => {
  const originalRun = healthChecks.run;

  group.teardown((): void => {
    healthChecks.run = originalRun;
  });

  test('live() should return 200 OK with success true and empty metadata', async ({ assert }) => {
    const controller = new HealthChecksController();
    const response = await controller.live();

    assert.equal(response.status, 200);
    assert.equal(response.message, 'Success');
    assert.deepEqual(response.data, { success: true });
    assert.deepEqual(response.metaData, {});
  });

  test('ready() should return 200 OK with health report when isHealthy is true', async ({ assert }) => {
    const mockReport: HealthCheckReport = {
      isHealthy: true,
      status: 'ok',
      finishedAt: new Date(),
      debugInfo: {
        pid: process.pid,
        ppid: process.ppid,
        uptime: process.uptime(),
        platform: process.platform,
        version: process.version,
      },
      checks: [
        {
          name: 'DiskSpaceCheck',
          isCached: false,
          finishedAt: new Date(),
          status: 'ok',
          message: 'Disk space within limits',
          meta: { free: '10GB' },
        },
        {
          name: 'MemoryHeapCheck',
          isCached: false,
          finishedAt: new Date(),
          status: 'ok',
          message: 'Heap within limits',
          meta: { used: '50MB' },
        },
      ],
    };

    healthChecks.run = (async (): Promise<HealthCheckReport> => mockReport) as typeof healthChecks.run;

    const controller = new HealthChecksController();
    const response = await controller.ready();

    assert.equal(response.status, 200);
    assert.equal(response.message, 'Success');
    assert.deepEqual(response.data, mockReport);
    assert.isTrue((response.data as HealthCheckReport).isHealthy);
  });

  test('ready() should throw ServiceUnavailableException when isHealthy is false', async ({ assert }) => {
    const mockReport: HealthCheckReport = {
      isHealthy: false,
      status: 'error',
      finishedAt: new Date(),
      debugInfo: {
        pid: process.pid,
        ppid: process.ppid,
        uptime: process.uptime(),
        platform: process.platform,
        version: process.version,
      },
      checks: [
        {
          name: 'DiskSpaceCheck',
          isCached: false,
          finishedAt: new Date(),
          status: 'error',
          message: 'Disk full error',
          meta: { free: '0MB' },
        },
      ],
    };

    healthChecks.run = (async (): Promise<HealthCheckReport> => mockReport) as typeof healthChecks.run;

    const controller = new HealthChecksController();
    let thrownError: ServiceUnavailableException | undefined;

    try {
      await controller.ready();
    } catch (error: unknown) {
      if (error instanceof ServiceUnavailableException) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.isTrue(thrownError instanceof ServiceUnavailableException);
    assert.equal(thrownError?.status, 503);
    assert.equal(thrownError?.message, 'Service Unavailable');
    assert.equal(thrownError?.code, 'E_SERVICE_UNAVAILABLE');
    assert.deepEqual(thrownError?.meta, mockReport as unknown as Record<string, unknown>);
  });

  test('ready() should propagate unexpected errors thrown by healthChecks.run', async ({ assert }) => {
    healthChecks.run = (async (): Promise<HealthCheckReport> => {
      throw new Error('Health check runner failed unexpectedly');
    }) as typeof healthChecks.run;

    const controller = new HealthChecksController();
    let thrownError: Error | undefined;

    try {
      await controller.ready();
    } catch (error: unknown) {
      if (error instanceof Error) {
        thrownError = error;
      }
    }

    assert.exists(thrownError);
    assert.equal(thrownError?.message, 'Health check runner failed unexpectedly');
  });
});
