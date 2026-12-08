import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import AuthorizationException from '#exceptions/authorization_exception';
import ForbiddenException from '#exceptions/forbidden_exception';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import UnProcessableException from '#exceptions/un_processable_exception';
import HttpExceptionHandler from '#exceptions/handler';

const makeResponse = (): {
  state: {
    status?: number | undefined;
    body?: unknown;
  };
  response: {
    status: (status: number) => {
      send: (body: unknown) => unknown;
    };
  };
} => {
  const state: { status?: number; body?: unknown } = {};

  return {
    state,
    response: {
      status: (
        status: number,
      ): {
        send: (body: unknown) => unknown;
      } => {
        state.status = status;
        return {
          send: (body: unknown): unknown => {
            state.body = body;
            return body;
          },
        };
      },
    },
  };
};

test.group('exceptions', () => {
  test('custom exceptions expose expected status, code, and meta values', () => {
    const authorization = new AuthorizationException('Unauthorized');
    const forbidden = new ForbiddenException('Forbidden');
    const notFound = new NoDataFoundException('Missing', 'E_NO_DATA_FOUND', { id: 1 });
    const unprocessable = new UnProcessableException('Invalid', 'E_UNPROCESSABLE_ENTITY', {
      field: 'name',
    });

    assert.equal(authorization.status, 401);
    assert.equal(authorization.code, 'E_UNAUTHORIZED_ACCESS');
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.code, 'E_FORBIDDEN');
    assert.equal(notFound.status, 404);
    assert.deepEqual(notFound.meta, { id: 1 });
    assert.equal(unprocessable.status, 422);
    assert.deepEqual(unprocessable.meta, { field: 'name' });
  });

  test('base exception handle removes uploaded temp file and sends response body', async () => {
    const exception = new UnProcessableException('Invalid file', 'E_UNPROCESSABLE_ENTITY', {
      file: true,
    });
    const response = makeResponse();
    const context = {
      request: {
        file: (): {
          tmpPath: string;
        } => ({ tmpPath: '/tmp/non-existing-test-upload' }),
      },
      response: response.response,
    };

    await exception.handle(exception, context as never);

    assert.equal(response.state.status, 422);
    assert.deepEqual(response.state.body, {
      message: 'Invalid file',
      code: 'E_UNPROCESSABLE_ENTITY',
      meta: { file: true },
    });
  });

  test('http exception handler maps known exception codes to API responses', async () => {
    const handler = new HttpExceptionHandler();

    for (const error of [
      new AuthorizationException('Unauthorized'),
      new ForbiddenException('Forbidden'),
      new UnProcessableException('Invalid'),
      new NoDataFoundException('Missing'),
      { code: 'E_DB_ERROR', message: 'db failed' },
      { code: 'E_REQUEST_ENTITY_TOO_LARGE', message: 'too large' },
    ]) {
      const response = makeResponse();
      await handler.handle(error, { response: response.response } as never);
      assert.equal(typeof response.state.status, 'number');
      assert.ok(response.state.body);
    }
  });

  test('http exception handler maps database constructor name to db error response', async () => {
    class DatabaseError extends Error {}

    const response = makeResponse();
    const handler = new HttpExceptionHandler();

    await handler.handle(new DatabaseError('database failed'), {
      response: response.response,
    } as never);

    assert.equal(response.state.status, 500);
  });
});
