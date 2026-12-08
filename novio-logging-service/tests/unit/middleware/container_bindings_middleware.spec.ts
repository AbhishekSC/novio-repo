import { test } from '@japa/runner';
import ContainerBindingsMiddleware from '#middleware/container_bindings_middleware';
import { HttpContext } from '@adonisjs/core/http';
import { Logger } from '@adonisjs/core/logger';
import type { NextFn } from '@adonisjs/core/types/http';

interface BoundValue {
  binding: unknown;
  value: unknown;
}

test.group('ContainerBindingsMiddleware', () => {
  test('should bind HttpContext and Logger to containerResolver and call next', async ({ assert }) => {
    const bindings: BoundValue[] = [];

    const mockLogger = {
      info: (): void => {},
    };

    const ctx = {
      logger: mockLogger,
      containerResolver: {
        bindValue: (binding: unknown, value: unknown): void => {
          bindings.push({ binding, value });
        },
      },
    } as unknown as HttpContext;

    let nextCalled = false;
    const next: NextFn = async (): Promise<string> => {
      nextCalled = true;
      return 'next-result';
    };

    const middleware = new ContainerBindingsMiddleware();
    const result = await middleware.handle(ctx, next);

    assert.isTrue(nextCalled);
    assert.equal(result, 'next-result');
    assert.equal(bindings.length, 2);

    assert.equal(bindings[0].binding, HttpContext);
    assert.equal(bindings[0].value, ctx);

    assert.equal(bindings[1].binding, Logger);
    assert.equal(bindings[1].value, mockLogger);
  });
});
