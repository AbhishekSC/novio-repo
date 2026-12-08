import { test } from '@japa/runner';
import BlockPublicIpMiddleware from '#middleware/block_public_ip_middleware';
import ForbiddenException from '#exceptions/forbidden_exception';
import CommonHelper from '#helpers/common';
import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';

test.group('BlockPublicIpMiddleware', () => {
  const createMockContext = (ip: string, url = '/api/v1/logs'): HttpContext =>
    ({
      request: {
        ip: (): string => ip,
        url: (): string => url,
      },
    }) as unknown as HttpContext;

  test('should allow request from localhost (127.0.0.1) and call next', async ({ assert }) => {
    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('127.0.0.1');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    await middleware.handle(ctx, next);
    assert.isTrue(nextCalled);
  });

  test('should allow request from private 10.x.x.x network', async ({ assert }) => {
    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('10.0.1.25');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    await middleware.handle(ctx, next);
    assert.isTrue(nextCalled);
  });

  test('should allow request from private 172.16.x.x network', async ({ assert }) => {
    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('172.16.0.10');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    await middleware.handle(ctx, next);
    assert.isTrue(nextCalled);
  });

  test('should allow request from private 192.168.x.x network', async ({ assert }) => {
    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('192.168.1.50');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    await middleware.handle(ctx, next);
    assert.isTrue(nextCalled);
  });

  test('should throw ForbiddenException for public IP address', async ({ assert }) => {
    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('8.8.8.8');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    let thrownError: ForbiddenException | undefined;

    try {
      await middleware.handle(ctx, next);
    } catch (error: unknown) {
      if (error instanceof ForbiddenException) {
        thrownError = error;
      }
    }

    assert.isFalse(nextCalled);
    assert.exists(thrownError);
    assert.isTrue(thrownError instanceof ForbiddenException);
    assert.equal(thrownError?.status, 403);
    assert.equal(thrownError?.message, 'Access Denied');
    assert.equal(thrownError?.code, 'E_FORBIDDEN');
  });

  test('should not block and call next if URL does not start with /', async ({ assert }) => {
    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('8.8.8.8', 'external-url');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    await middleware.handle(ctx, next);
    assert.isTrue(nextCalled);
  });

  test('should delegate check to CommonHelper.isIpV4PrivateAddress', async ({ assert }) => {
    const originalIsPrivate = CommonHelper.isIpV4PrivateAddress;

    CommonHelper.isIpV4PrivateAddress = (): boolean => true;

    const middleware = new BlockPublicIpMiddleware();
    const ctx = createMockContext('203.0.113.1');

    let nextCalled = false;
    const next: NextFn = async (): Promise<void> => {
      nextCalled = true;
    };

    await middleware.handle(ctx, next);
    assert.isTrue(nextCalled);

    CommonHelper.isIpV4PrivateAddress = originalIsPrivate;
  });
});
