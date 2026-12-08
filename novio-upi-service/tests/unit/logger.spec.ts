import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import AppLogger from '#libraries/logger/logger';
import CommonHelper from '#helpers/common';

test.group('AppLogger', (group) => {
  const originalSendToLms = AppLogger.sendToLms;
  const originalLogObject = AppLogger.logObject;
  const originalIsProduction = CommonHelper.isProduction;
  const originalFetch = globalThis.fetch;

  group.each.setup(() => {
    return (): void => {
      AppLogger.sendToLms = originalSendToLms;
      AppLogger.logObject = originalLogObject;
      CommonHelper.isProduction = originalIsProduction;
      globalThis.fetch = originalFetch;
    };
  });

  test('resolves log file path and creates a writable log stream', () => {
    const stream = AppLogger.getLogStream();

    assert.equal(AppLogger.file().endsWith('/logs/app.log'), true);
    assert.equal(typeof stream.write, 'function');
    stream.end();
  });

  test('normalizes errors and resolves log levels from status codes', () => {
    const error = Object.assign(new Error('boom'), {
      code: 'E_BOOM',
      messages: [{ message: 'Invalid' }],
    });

    assert.deepEqual(AppLogger.normalizeError(undefined), undefined);
    assert.deepEqual(AppLogger.normalizeError(error, true), {
      message: 'boom',
      code: 'E_BOOM',
      messages: [{ message: 'Invalid' }],
      stack: error.stack,
    });
    assert.equal(AppLogger.getLogLevel(200), 'info');
    assert.equal(AppLogger.getLogLevel(404), 'warn');
    assert.equal(AppLogger.getLogLevel(500), 'error');
  });

  test('logObject sends normalized object to LMS and tolerates LMS errors', async () => {
    const lmsCalls: Record<string, unknown>[] = [];
    AppLogger.sendToLms = async (message): Promise<void> => {
      lmsCalls.push(message);
    };

    await AppLogger.logObject({ statusCode: 500, error: new Error('failed') }, 'message', 'info');

    assert.equal(lmsCalls.length, 1);
    assert.deepEqual(lmsCalls[0].error, {
      message: 'failed',
      code: undefined,
      stack: (lmsCalls[0].error as { stack?: string }).stack,
    });

    AppLogger.sendToLms = async (): Promise<void> => {
      throw new Error('lms failed');
    };
    await AppLogger.logObject({ statusCode: 200 }, 'message', 'info');
  });

  test('log redacts sensitive headers and body fields before logging request context', async () => {
    const logCalls: Record<string, unknown>[] = [];
    AppLogger.logObject = async (object): Promise<void> => {
      logCalls.push(object);
    };

    await AppLogger.log(new Error('http failed'), {
      request: {
        headers: () => ({ 'authorization': 'secret', 'x-api-key': 'secret', 'source': 'ios' }),
        ip: () => '127.0.0.1',
        url: () => '/upi',
        method: () => 'POST',
        body: () => ({ report: 'raw', reportRaw: 'raw', keep: 'yes' }),
        startTime: process.hrtime.bigint(),
      },
      response: {
        getStatus: () => 422,
      },
    } as never);

    assert.equal(logCalls.length, 1);
    assert.deepEqual(logCalls[0].headers, { source: 'ios' });
    assert.deepEqual(logCalls[0].body, { keep: 'yes' });
    assert.equal(logCalls[0].context, 'http-request');
  });

  test('sendToLms skips non-production and posts production logs', async () => {
    const fetchCalls: Array<{ url: string; options: RequestInit }> = [];
    CommonHelper.isProduction = (): boolean => false;
    globalThis.fetch = async (url, options): Promise<Response> => {
      fetchCalls.push({ url: String(url), options: options ?? {} });
      return { ok: true } as Response;
    };

    await AppLogger.sendToLms({ message: 'skip' });
    assert.equal(fetchCalls.length, 0);

    CommonHelper.isProduction = (): boolean => true;
    await AppLogger.sendToLms({ message: 'send' });

    assert.equal(fetchCalls.length, 1);
    assert.equal(fetchCalls[0].url, 'https://log-api.newrelic.com/log/v1');
    assert.equal(fetchCalls[0].options.method, 'POST');

    globalThis.fetch = async (): Promise<Response> =>
      ({ ok: false, status: 500, statusText: 'Server Error' }) as Response;
    await assert.rejects(() => AppLogger.sendToLms({ message: 'fail' }), /LMS responded with 500 Server Error/);
  });
});
