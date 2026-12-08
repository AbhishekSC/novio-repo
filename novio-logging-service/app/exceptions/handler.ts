import newrelic from 'newrelic';
import app from '@adonisjs/core/services/app';
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http';
import CommonHelper from '#helpers/common';
import { ResponseBuilder, type ApiResponse } from '#helpers/response';

export default class HttpExceptionHandler extends ExceptionHandler {
  /**
   * In debug mode, the exception handler will display verbose errors
   * with pretty printed stack traces.
   */
  protected debug = !app.inProduction;

  /**
   * The method is used for handling errors and returning
   * response to the client
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async handle(error: any, ctx: HttpContext): Promise<any> {
    let errorResponse: Readonly<ApiResponse>;
    switch (error?.code) {
      case 'E_UNAUTHORIZED_ACCESS':
        errorResponse = new ResponseBuilder({
          message: error.message,
          status: 401,
          code: error.code,
          metaData: error.meta,
        }).build();
        return ctx.response.status(401).send(errorResponse);

      case 'E_FORBIDDEN':
        errorResponse = new ResponseBuilder({
          message: error.message,
          status: 403,
          code: error.code,
          metaData: error.meta,
        }).build();
        return ctx.response.status(403).send(errorResponse);

      case 'E_UNPROCESSABLE_ENTITY':
        errorResponse = new ResponseBuilder({
          message: error.message,
          status: 422,
          code: error.code,
          metaData: error.meta,
        }).build();
        return ctx.response.status(422).send(errorResponse);

      case 'E_DB_ERROR':
        errorResponse = new ResponseBuilder({
          message: 'Oops! Something went wrong.',
          status: 500,
          code: 'E_DB_ERROR',
        }).build();
        return ctx.response.status(500).send(errorResponse);

      case 'E_NO_DATA_FOUND':
        errorResponse = new ResponseBuilder({
          message: error.message,
          status: 404,
          code: error.code,
          metaData: error.meta,
        }).build();
        return ctx.response.status(404).send(errorResponse);
      case 'E_SERVICE_UNAVAILABLE':
        errorResponse = new ResponseBuilder({
          message: error.message,
          status: 503,
          code: error.code,
          metaData: error.meta,
        }).build();
        return ctx.response.status(503).send(errorResponse);
      case 'E_REQUEST_ENTITY_TOO_LARGE':
        errorResponse = new ResponseBuilder({
          message: 'Uploaded file is too large, maximum file size is 20MB.',
          status: 422,
          code: error.code,
        }).build();
        return ctx.response.status(422).send(errorResponse);
      default:
        break;
    }
    if (error?.constructor?.name === 'DatabaseError') {
      errorResponse = new ResponseBuilder({
        message: 'Oops! Something went wrong.',
        status: 500,
        code: 'E_DB_ERROR',
      }).build();
      return ctx.response.status(500).send(errorResponse);
    }

    if (error.messages) {
      error.messages = CommonHelper.toSnakeCase(error.messages);
    }

    return super.handle(error, ctx);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async report(error: unknown, ctx: HttpContext): Promise<any> {
    try {
      newrelic.noticeError(error as Error);
    } catch (e) {
      ctx.logger.warn({ err: e }, 'Failed to report error to New Relic');
    }
    return super.report(error, ctx);
  }
}
