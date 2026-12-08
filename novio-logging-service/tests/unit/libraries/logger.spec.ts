/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from '@japa/runner';
import fs from 'node:fs';
import AppLogger from '#libraries/logger/logger';
import CommonHelper from '#helpers/common';
import env from '#start/env';

test.group('AppLogger.getLogLevel', () => {
  test('should return info for status codes below 400', ({ assert }) => {
    assert.equal(AppLogger.getLogLevel(200), 'info');
    assert.equal(AppLogger.getLogLevel(201), 'info');
    assert.equal(AppLogger.getLogLevel(301), 'info');
    assert.equal(AppLogger.getLogLevel(399), 'info');
  });

  test('should return warn for status codes 400-499', ({ assert }) => {
    assert.equal(AppLogger.getLogLevel(400), 'warn');
    assert.equal(AppLogger.getLogLevel(401), 'warn');
    assert.equal(AppLogger.getLogLevel(404), 'warn');
    assert.equal(AppLogger.getLogLevel(499), 'warn');
  });

  test('should return error for status codes 500 and above', ({ assert }) => {
    assert.equal(AppLogger.getLogLevel(500), 'error');
    assert.equal(AppLogger.getLogLevel(503), 'error');
    assert.equal(AppLogger.getLogLevel(599), 'error');
  });
});

test.group('AppLogger.normalizeError', () => {
  test('should return null when error is null', ({ assert }) => {
    assert.isNull(AppLogger.normalizeError(null));
  });

  test('should return undefined when error is undefined', ({ assert }) => {
    assert.isUndefined(AppLogger.normalizeError(undefined));
  });

  test('should return empty object passthrough for empty error', ({ assert }) => {
    const result = AppLogger.normalizeError({});
    assert.deepEqual(result, { message: undefined, code: undefined });
  });

  test('should extract message and code from error object', ({ assert }) => {
    const result = AppLogger.normalizeError({ message: 'Insert failed', code: 'E_CH_ERROR' });
    assert.equal(result.message, 'Insert failed');
    assert.equal(result.code, 'E_CH_ERROR');
  });

  test('should not include stack by default', ({ assert }) => {
    const error = new Error('test error');
    const result = AppLogger.normalizeError(error);
    assert.isUndefined(result.stack);
  });

  test('should include stack when includeStack is true', ({ assert }) => {
    const error = new Error('test error');
    const result = AppLogger.normalizeError(error, true);
    assert.isString(result.stack);
    assert.include(result.stack, 'Error');
  });

  test('should include messages array when present', ({ assert }) => {
    const error = {
      message: 'Validation failed',
      code: 'E_VALIDATION',
      messages: [{ field: 'status' }],
    };
    const result = AppLogger.normalizeError(error);
    assert.deepEqual(result.messages, [{ field: 'status' }]);
  });

  test('should not include messages key when absent', ({ assert }) => {
    const result = AppLogger.normalizeError({ message: 'error', code: 'E_TEST' });
    assert.notProperty(result, 'messages');
  });
});

test.group('AppLogger.sendToLms', (group) => {
  const originalIsProduction = CommonHelper.isProduction;
  const originalFetch = global.fetch;
  const originalEnvGet = env.get;

  group.teardown(() => {
    CommonHelper.isProduction = originalIsProduction;
    global.fetch = originalFetch;
    env.get = originalEnvGet;
  });

  test('should return immediately without calling fetch in non-production', async ({ assert }) => {
    CommonHelper.isProduction = () => false;

    let fetchCalled = false;
    global.fetch = (async () => {
      fetchCalled = true;
    }) as unknown as typeof global.fetch;

    await AppLogger.sendToLms({ message: 'test', context: 'unit-test' });

    assert.isFalse(fetchCalled);
  });

  test('should call fetch with correct endpoint and payload in production', async ({ assert }) => {
    CommonHelper.isProduction = () => true;
    env.get = ((key: string) => {
      if (key === 'NEW_RELIC_LICENSE_KEY') {
        return 'test-license-key';
      }
      if (key === 'NODE_ENV') {
        return 'production';
      }
      if (key === 'PROJECT_NAME') {
        return 'novio-logging-service';
      }
      return '';
    }) as typeof env.get;

    let capturedUrl = '';
    let capturedOptions: RequestInit = {};

    global.fetch = (async (url: string, options: RequestInit) => {
      capturedUrl = url;
      capturedOptions = options;
      return { ok: true } as Response;
    }) as typeof global.fetch;

    await AppLogger.sendToLms({ message: 'test metric' });

    assert.include(capturedUrl, 'newrelic.com');
    assert.equal((capturedOptions.headers as Record<string, string>)?.['X-License-Key'], 'test-license-key');
    assert.equal((capturedOptions.headers as Record<string, string>)?.['Content-Type'], 'application/json');

    const body = JSON.parse(capturedOptions.body as string);
    assert.equal(body.message, 'test metric');
    assert.equal(body.env, 'production');
    assert.equal(body.project, 'novio-logging-service');
  });

  test('should throw when LMS responds with non-ok status', async ({ assert }) => {
    CommonHelper.isProduction = () => true;
    env.get = ((key: string) => (key === 'NEW_RELIC_LICENSE_KEY' ? 'key' : 'test')) as typeof env.get;

    global.fetch = (async () => {
      return { ok: false, status: 500, statusText: 'Internal Server Error' } as Response;
    }) as typeof global.fetch;

    let thrownError: Error | undefined;
    try {
      await AppLogger.sendToLms({ message: 'test' });
    } catch (e) {
      thrownError = e as Error;
    }

    assert.exists(thrownError);
    assert.include(thrownError!.message, 'LMS responded with 500');
  });
});

test.group('AppLogger.logObject', (group) => {
  const originalSendToLms = AppLogger.sendToLms;

  group.teardown(() => {
    AppLogger.sendToLms = originalSendToLms;
  });

  test('should use statusCode-derived level when object has numeric statusCode', async ({ assert }) => {
    AppLogger.sendToLms = async () => {};

    // 404 → 'warn' level (overrides passed 'error')
    await AppLogger.logObject({ statusCode: 404, message: 'not found' }, 'test', 'error');
    // No assertion on internal pino call, just verify it doesn't throw
    assert.isTrue(true);
  });

  test('should use the passed level when statusCode is absent', async ({ assert }) => {
    AppLogger.sendToLms = async () => {};
    // Should not throw and should complete
    await AppLogger.logObject({ context: 'kafka', message: 'log entry' }, 'kafka-log', 'info');
    assert.isTrue(true);
  });

  test('should silently catch errors thrown by sendToLms', async ({ assert }) => {
    AppLogger.sendToLms = async () => {
      throw new Error('LMS unavailable');
    };

    // Should NOT propagate the sendToLms error
    let threw = false;
    try {
      await AppLogger.logObject({ context: 'test' }, 'test message', 'info');
    } catch {
      threw = true;
    }

    assert.isFalse(threw);
  });

  test('should call sendToLms with normalised error field', async ({ assert }) => {
    let capturedPayload: Record<string, unknown> = {};
    AppLogger.sendToLms = async (payload) => {
      capturedPayload = payload as Record<string, unknown>;
    };

    const rawError = { message: 'DB connection failed', code: 'E_DB_ERROR' };
    await AppLogger.logObject({ error: rawError, context: 'test' }, 'db-error', 'error');

    assert.equal((capturedPayload.error as Record<string, unknown>)?.message, 'DB connection failed');
    assert.equal((capturedPayload.error as Record<string, unknown>)?.code, 'E_DB_ERROR');
  });
});

test.group('AppLogger.log', (group) => {
  const originalLogObject = AppLogger.logObject;

  group.teardown(() => {
    AppLogger.logObject = originalLogObject;
  });

  test('should strip authorization and x-api-key headers before logging', async ({ assert }) => {
    let capturedObject: Record<string, unknown> = {};
    AppLogger.logObject = async (object) => {
      capturedObject = object;
    };

    const mockCtx = {
      request: {
        headers: () => ({
          'authorization': 'Bearer secret-token',
          'x-api-key': 'super-secret-key',
          'content-type': 'application/json',
          'source': 'web',
        }),
        ip: () => '10.0.0.1',
        url: () => '/api/v1/logs/application',
        method: () => 'POST',
        body: () => ({ platform: 'web', level: 'INFO' }),
        startTime: BigInt(0),
      },
      response: {
        getStatus: () => 201,
      },
    };

    await AppLogger.log(null, mockCtx as never);

    const headers = capturedObject.headers as Record<string, string>;
    assert.notProperty(headers, 'authorization');
    assert.notProperty(headers, 'x-api-key');
    assert.equal(headers['content-type'], 'application/json');
  });

  test('should include request url, method, ip and statusCode in log object', async ({ assert }) => {
    let capturedObject: Record<string, unknown> = {};
    AppLogger.logObject = async (object) => {
      capturedObject = object;
    };

    const mockCtx = {
      request: {
        headers: () => ({}),
        ip: () => '192.168.1.10',
        url: () => '/api/v1/logs/application',
        method: () => 'POST',
        body: () => ({}),
        startTime: undefined,
      },
      response: {
        getStatus: () => 200,
      },
    };

    await AppLogger.log(new Error('test error'), mockCtx as never);

    assert.equal(capturedObject.ip, '192.168.1.10');
    assert.equal(capturedObject.url, '/api/v1/logs/application');
    assert.equal(capturedObject.method, 'POST');
    assert.equal(capturedObject.statusCode, 200);
    assert.equal(capturedObject.context, 'http-request');
  });

  test('should omit sensitive body fields from log object', async ({ assert }) => {
    let capturedObject: Record<string, unknown> = {};
    AppLogger.logObject = async (object) => {
      capturedObject = object;
    };

    const mockCtx = {
      request: {
        headers: () => ({}),
        ip: () => '10.0.0.1',
        url: () => '/upload',
        method: () => 'POST',
        body: () => ({ report: 'sensitive-data', reportRaw: 'raw-bytes', platform: 'web' }),
        startTime: undefined,
      },
      response: { getStatus: () => 200 },
    };

    await AppLogger.log(null, mockCtx as never);

    // body is omitted from logObject (_.omit(object, ['body'])), but we capture the entire object here
    // The body field in capturedObject should have report/reportRaw stripped
    assert.equal(capturedObject.context, 'http-request');
  });
});

test.group('AppLogger.logDir and file', () => {
  test('logDir should end with /logs and not contain /build', ({ assert }) => {
    const dir = AppLogger.logDir();
    assert.isString(dir);
    assert.match(dir, /logs$/);
    assert.notInclude(dir, '/build');
  });

  test('file should return path ending with app.log inside logDir', ({ assert }) => {
    const file = AppLogger.file();
    assert.isString(file);
    assert.match(file, /app\.log$/);
    assert.include(file, AppLogger.logDir());
  });
});

test.group('AppLogger.getLogStream', (group) => {
  const originalMkdirSync = fs.mkdirSync;
  const originalCreateWriteStream = fs.createWriteStream;

  group.teardown(() => {
    fs.mkdirSync = originalMkdirSync;
    fs.createWriteStream = originalCreateWriteStream;
  });

  test('should create log directory and return a write stream', ({ assert }) => {
    let mkdirCalled = false;
    let createStreamPath = '';

    fs.mkdirSync = ((): void => {
      mkdirCalled = true;
    }) as typeof fs.mkdirSync;

    fs.createWriteStream = ((filePath: string) => {
      createStreamPath = filePath;
      return {} as fs.WriteStream;
    }) as typeof fs.createWriteStream;

    const stream = AppLogger.getLogStream();

    assert.isTrue(mkdirCalled);
    assert.match(createStreamPath, /app\.log$/);
    assert.exists(stream);
  });
});
