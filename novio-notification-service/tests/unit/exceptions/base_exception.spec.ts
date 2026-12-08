import { test } from '@japa/runner';
import fs from 'node:fs';
import BaseException from '#exceptions/base_exception';
import ForbiddenException from '#exceptions/forbidden_exception';

class TestException extends BaseException {}

test.group('BaseException', (group) => {
  const originalUnlink = fs.promises.unlink;

  group.teardown(() => {
    fs.promises.unlink = originalUnlink;
  });

  test('should delete uploaded file and send formatted error response', async ({ assert }) => {
    const unlinkCalls: string[] = [];
    let statusCode = 0;
    let responsePayload: Record<string, unknown> | undefined;

    fs.promises.unlink = (async (path: string) => {
      unlinkCalls.push(path);
    }) as typeof fs.promises.unlink;

    const error = new TestException('Upload failed', 422, 'E_UPLOAD_FAILED', { field: 'file' });

    await error.handle(error, {
      request: {
        file: (): { tmpPath: string } => ({ tmpPath: '/tmp/upload-file' }),
      },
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

    assert.deepEqual(unlinkCalls, ['/tmp/upload-file']);
    assert.equal(statusCode, 422);
    assert.deepEqual(responsePayload, {
      message: 'Upload failed',
      code: 'E_UPLOAD_FAILED',
      meta: { field: 'file' },
    });
  });

  test('should ignore unlink failures and still send the response', async ({ assert }) => {
    let statusCode = 0;

    fs.promises.unlink = (async () => {
      throw new Error('unlink failed');
    }) as typeof fs.promises.unlink;

    const error = new TestException('Forbidden', 403, 'E_FORBIDDEN');

    await error.handle(error, {
      request: {
        file: (): { tmpPath: string } => ({ tmpPath: '/tmp/upload-file' }),
      },
      response: {
        status(code: number) {
          statusCode = code;
          return this;
        },
        send() {},
      },
    } as never);

    assert.equal(statusCode, 403);
  });

  test('should set forbidden exception defaults', ({ assert }) => {
    const error = new ForbiddenException('Access denied');

    assert.equal(error.status, 403);
    assert.equal(error.code, 'E_FORBIDDEN');
    assert.equal(error.message, 'Access denied');
  });
});
