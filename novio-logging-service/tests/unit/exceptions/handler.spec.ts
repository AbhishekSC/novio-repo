import { test } from '@japa/runner';
import HttpExceptionHandler from '#exceptions/handler';
import newrelic from 'newrelic';
import { ExceptionHandler, type HttpContext } from '@adonisjs/core/http';
import type { ApiResponse } from '#helpers/response';

interface MockResponse {
  statusCode: number;
  responsePayload: Readonly<ApiResponse> | unknown;
  status(code: number): MockResponse;
  send(payload: Readonly<ApiResponse> | unknown): MockResponse;
}

interface MockLogger {
  warnLogs: Array<{ obj: unknown; message: string }>;
  warn(obj: unknown, message: string): void;
}

const createMockContext = (): {
  ctx: HttpContext;
  response: MockResponse;
  logger: MockLogger;
} => {
  const response: MockResponse = {
    statusCode: 200,
    responsePayload: undefined,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    send(payload: Readonly<ApiResponse> | unknown) {
      this.responsePayload = payload;
      return this;
    },
  };

  const logger: MockLogger = {
    warnLogs: [],
    warn(obj: unknown, message: string) {
      this.warnLogs.push({ obj, message });
    },
  };

  const ctx = {
    response,
    logger,
  } as unknown as HttpContext;

  return { ctx, response, logger };
};

class DatabaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}

test.group('HttpExceptionHandler - handle', (group) => {
  const originalSuperHandle = ExceptionHandler.prototype.handle;

  group.teardown((): void => {
    ExceptionHandler.prototype.handle = originalSuperHandle;
  });

  test('should handle E_UNAUTHORIZED_ACCESS with status 401 and metadata', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_UNAUTHORIZED_ACCESS',
      message: 'Invalid or expired token',
      meta: { authScheme: 'Bearer' },
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 401);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 401);
    assert.equal(payload.code, 'E_UNAUTHORIZED_ACCESS');
    assert.equal(payload.message, 'Invalid or expired token');
    assert.deepEqual(payload.metaData, { authScheme: 'Bearer' });
  });

  test('should handle E_FORBIDDEN with status 403 and metadata', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_FORBIDDEN',
      message: 'Access is denied',
      meta: { requiredPermission: 'admin:write' },
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 403);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 403);
    assert.equal(payload.code, 'E_FORBIDDEN');
    assert.equal(payload.message, 'Access is denied');
    assert.deepEqual(payload.metaData, { requiredPermission: 'admin:write' });
  });

  test('should handle E_UNPROCESSABLE_ENTITY with status 422 and metadata', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_UNPROCESSABLE_ENTITY',
      message: 'Validation failed for request body',
      meta: { fields: ['identifier', 'platform'] },
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 422);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 422);
    assert.equal(payload.code, 'E_UNPROCESSABLE_ENTITY');
    assert.equal(payload.message, 'Validation failed for request body');
    assert.deepEqual(payload.metaData, { fields: ['identifier', 'platform'] });
  });

  test('should handle E_DB_ERROR with status 500 and generic message', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_DB_ERROR',
      message: 'Raw database connection timeout: 127.0.0.1:8123',
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 500);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 500);
    assert.equal(payload.code, 'E_DB_ERROR');
    assert.equal(payload.message, 'Oops! Something went wrong.');
  });

  test('should handle E_NO_DATA_FOUND with status 404 and metadata', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_NO_DATA_FOUND',
      message: 'Requested log entry not found',
      meta: { eventId: 'evt-999' },
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 404);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 404);
    assert.equal(payload.code, 'E_NO_DATA_FOUND');
    assert.equal(payload.message, 'Requested log entry not found');
    assert.deepEqual(payload.metaData, { eventId: 'evt-999' });
  });

  test('should handle E_SERVICE_UNAVAILABLE with status 503 and metadata', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_SERVICE_UNAVAILABLE',
      message: 'Kafka broker is currently unreachable',
      meta: { service: 'novio-application-service' },
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 503);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 503);
    assert.equal(payload.code, 'E_SERVICE_UNAVAILABLE');
    assert.equal(payload.message, 'Kafka broker is currently unreachable');
    assert.deepEqual(payload.metaData, { service: 'novio-application-service' });
  });

  test('should handle E_REQUEST_ENTITY_TOO_LARGE with status 422 and custom message', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = {
      code: 'E_REQUEST_ENTITY_TOO_LARGE',
      message: 'Payload too large',
    };

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 422);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 422);
    assert.equal(payload.code, 'E_REQUEST_ENTITY_TOO_LARGE');
    assert.equal(payload.message, 'Uploaded file is too large, maximum file size is 20MB.');
  });

  test('should handle DatabaseError instance with status 500 and generic message', async ({ assert }) => {
    const handler = new HttpExceptionHandler();
    const { ctx, response } = createMockContext();

    const error = new DatabaseError('Failed to execute query');

    await handler.handle(error, ctx);

    assert.equal(response.statusCode, 500);
    const payload = response.responsePayload as Readonly<ApiResponse>;
    assert.equal(payload.status, 500);
    assert.equal(payload.code, 'E_DB_ERROR');
    assert.equal(payload.message, 'Oops! Something went wrong.');
  });

  test('should convert error.messages keys to snake_case and delegate to super.handle', async ({ assert }) => {
    let superHandleCalled = false;
    let receivedError: unknown;

    ExceptionHandler.prototype.handle = async function (error: unknown): Promise<unknown> {
      superHandleCalled = true;
      receivedError = error;
      return null;
    };

    const handler = new HttpExceptionHandler();
    const { ctx } = createMockContext();

    const error = {
      name: 'CustomValidationError',
      messages: {
        userId: 'Field is required',
        accountDetails: {
          accountNumber: 'Invalid digits',
        },
      },
    };

    await handler.handle(error, ctx);

    assert.isTrue(superHandleCalled);
    assert.deepEqual((receivedError as { messages: Record<string, unknown> }).messages, {
      user_id: 'Field is required',
      account_details: {
        account_number: 'Invalid digits',
      },
    });
  });

  test('should delegate generic error to super.handle when no custom code or messages exist', async ({ assert }) => {
    let superHandleCalled = false;
    let receivedError: unknown;

    ExceptionHandler.prototype.handle = async function (error: unknown): Promise<unknown> {
      superHandleCalled = true;
      receivedError = error;
      return null;
    };

    const handler = new HttpExceptionHandler();
    const { ctx } = createMockContext();

    const error = new Error('Generic unhandled runtime error');

    await handler.handle(error, ctx);

    assert.isTrue(superHandleCalled);
    assert.equal((receivedError as Error).message, 'Generic unhandled runtime error');
  });
});

test.group('HttpExceptionHandler - report', (group) => {
  const originalNoticeError = newrelic.noticeError;
  const originalSuperReport = ExceptionHandler.prototype.report;

  group.teardown((): void => {
    newrelic.noticeError = originalNoticeError;
    ExceptionHandler.prototype.report = originalSuperReport;
  });

  test('should report error to New Relic and delegate to super.report', async ({ assert }) => {
    let capturedError: Error | undefined;
    let superReportCalled = false;

    newrelic.noticeError = ((error: Error): void => {
      capturedError = error;
    }) as typeof newrelic.noticeError;

    ExceptionHandler.prototype.report = async function (): Promise<void> {
      superReportCalled = true;
    };

    const handler = new HttpExceptionHandler();
    const { ctx } = createMockContext();

    const testError = new Error('Critical service failure');
    await handler.report(testError, ctx);

    assert.equal(capturedError?.message, 'Critical service failure');
    assert.isTrue(superReportCalled);
  });

  test('should catch New Relic error and log warning when noticeError throws', async ({ assert }) => {
    let superReportCalled = false;

    newrelic.noticeError = ((): void => {
      throw new Error('New Relic daemon is down');
    }) as typeof newrelic.noticeError;

    ExceptionHandler.prototype.report = async function (): Promise<void> {
      superReportCalled = true;
    };

    const handler = new HttpExceptionHandler();
    const { ctx, logger } = createMockContext();

    const testError = new Error('Some application error');
    await handler.report(testError, ctx);

    assert.equal(logger.warnLogs.length, 1);
    assert.equal(logger.warnLogs[0].message, 'Failed to report error to New Relic');
    assert.equal(((logger.warnLogs[0].obj as { err: Error }).err as Error).message, 'New Relic daemon is down');
    assert.isTrue(superReportCalled);
  });
});
