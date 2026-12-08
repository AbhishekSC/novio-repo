import { test } from '@japa/runner';
import fs from 'node:fs';
import BaseException from '#exceptions/base_exception';
import AuthorizationException from '#exceptions/authorization_exception';
import ForbiddenException from '#exceptions/forbidden_exception';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import ServiceUnavailableException from '#exceptions/service_unavailable_exception';
import UnProcessableException from '#exceptions/un_processable_exception';

class TestException extends BaseException {}

test.group('BaseException', (group) => {
  const originalUnlink = fs.promises.unlink;

  group.teardown(() => {
    fs.promises.unlink = originalUnlink;
  });

  test('should send formatted error response with message, code and meta', async ({ assert }) => {
    let statusCode = 0;
    let responsePayload: Record<string, unknown> | undefined;

    const error = new TestException('Something failed', 422, 'E_TEST_ERROR', {
      field: 'identifier',
    });

    await error.handle(error, {
      request: { file: () => null },
      response: {
        status(code: number) {
          statusCode = code;
          return this;
        },
        send(payload: Record<string, unknown>) {
          responsePayload = payload;
        },
      },
    } as never);

    assert.equal(statusCode, 422);
    assert.deepEqual(responsePayload, {
      message: 'Something failed',
      code: 'E_TEST_ERROR',
      meta: { field: 'identifier' },
    });
  });

  test('should delete uploaded temp file before sending response', async ({ assert }) => {
    const unlinkCalls: string[] = [];

    fs.promises.unlink = (async (path: string) => {
      unlinkCalls.push(path);
    }) as typeof fs.promises.unlink;

    const error = new TestException('Upload failed', 422, 'E_UPLOAD_FAILED');

    await error.handle(error, {
      request: {
        file: () => ({ tmpPath: '/tmp/test-upload' }),
      },
      response: {
        status() {
          return this;
        },
        send() {},
      },
    } as never);

    assert.deepEqual(unlinkCalls, ['/tmp/test-upload']);
  });

  test('should not delete file when no file is present in request', async ({ assert }) => {
    const unlinkCalls: string[] = [];

    fs.promises.unlink = (async (path: string) => {
      unlinkCalls.push(path);
    }) as typeof fs.promises.unlink;

    const error = new TestException('Error', 400, 'E_BAD_REQUEST');

    await error.handle(error, {
      request: { file: () => null },
      response: {
        status() {
          return this;
        },
        send() {},
      },
    } as never);

    assert.isEmpty(unlinkCalls);
  });

  test('should ignore unlink failures and still send the response', async ({ assert }) => {
    let statusCode = 0;

    fs.promises.unlink = (async () => {
      throw new Error('ENOENT: no such file');
    }) as typeof fs.promises.unlink;

    const error = new TestException('Error', 500, 'E_SERVER_ERROR');

    await error.handle(error, {
      request: {
        file: () => ({ tmpPath: '/tmp/missing-file' }),
      },
      response: {
        status(code: number) {
          statusCode = code;
          return this;
        },
        send() {},
      },
    } as never);

    assert.equal(statusCode, 500);
  });

  test('AuthorizationException should default to 401 and E_UNAUTHORIZED_ACCESS', ({ assert }) => {
    const error = new AuthorizationException('Unauthorized');
    assert.equal(error.status, 401);
    assert.equal(error.code, 'E_UNAUTHORIZED_ACCESS');
    assert.equal(error.message, 'Unauthorized');
  });

  test('AuthorizationException should accept a custom code', ({ assert }) => {
    const error = new AuthorizationException('Token expired', 'E_TOKEN_EXPIRED');
    assert.equal(error.code, 'E_TOKEN_EXPIRED');
  });

  test('ForbiddenException should default to 403 and E_FORBIDDEN', ({ assert }) => {
    const error = new ForbiddenException('Access Denied');
    assert.equal(error.status, 403);
    assert.equal(error.code, 'E_FORBIDDEN');
    assert.equal(error.message, 'Access Denied');
  });

  test('NoDataFoundException should default to 404 and E_NO_DATA_FOUND', ({ assert }) => {
    const error = new NoDataFoundException('Record not found');
    assert.equal(error.status, 404);
    assert.equal(error.code, 'E_NO_DATA_FOUND');
    assert.equal(error.message, 'Record not found');
  });

  test('NoDataFoundException should carry meta payload', ({ assert }) => {
    const error = new NoDataFoundException('Not found', 'E_NO_DATA_FOUND', { id: 123 });
    assert.deepEqual(error.meta, { id: 123 });
  });

  test('UnProcessableException should default to 422 and E_UNPROCESSABLE_ENTITY', ({ assert }) => {
    const error = new UnProcessableException('Validation failed');
    assert.equal(error.status, 422);
    assert.equal(error.code, 'E_UNPROCESSABLE_ENTITY');
  });

  test('ServiceUnavailableException should default to 503 and E_SERVICE_UNAVAILABLE', ({ assert }) => {
    const error = new ServiceUnavailableException('Service down');
    assert.equal(error.status, 503);
    assert.equal(error.code, 'E_SERVICE_UNAVAILABLE');
  });

  test('ServiceUnavailableException should carry meta payload', ({ assert }) => {
    const error = new ServiceUnavailableException('Down', 'E_SERVICE_UNAVAILABLE', {
      healthy: false,
    });
    assert.deepEqual(error.meta, { healthy: false });
  });
});
