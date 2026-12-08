import { test } from '@japa/runner';
import ForceJsonResponseMiddleware from '#middleware/force_json_response_middleware';
import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';

interface RawHeaders {
  accept?: string;
  [key: string]: string | undefined;
}

test.group('ForceJsonResponseMiddleware', () => {
  test('should set request headers accept to application/json and call next', async ({ assert }) => {
    const headers: RawHeaders = {
      accept: 'text/html',
      host: 'localhost:3333',
    };

    const ctx = {
      request: {
        request: {
          headers,
        },
      },
    } as unknown as HttpContext;

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    const middleware = new ForceJsonResponseMiddleware();
    await middleware.handle(ctx, next);

    assert.isTrue(nextCalled);
    assert.equal(headers.accept, 'application/json');
  });

  test('should set accept header when no initial accept header is present', async ({ assert }) => {
    const headers: RawHeaders = {};

    const ctx = {
      request: {
        request: {
          headers,
        },
      },
    } as unknown as HttpContext;

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    const middleware = new ForceJsonResponseMiddleware();
    await middleware.handle(ctx, next);

    assert.isTrue(nextCalled);
    assert.equal(headers.accept, 'application/json');
  });
});
