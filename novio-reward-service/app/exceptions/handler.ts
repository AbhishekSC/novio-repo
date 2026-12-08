import newrelic from 'newrelic';
import app from '@adonisjs/core/services/app';
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http';
import _ from 'lodash';
import CommonHelper from '#helpers/common';

export default class HttpExceptionHandler extends ExceptionHandler {
  protected debug = !app.inProduction;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async handle(error: any, ctx: HttpContext): Promise<any> {
    if (error?.constructor?.name === 'DatabaseError') {
      return ctx.response.status(500).send({ message: 'Oops! Something went wrong.', code: 'E_DB_ERROR' });
    } else if (error.code === 'E_REQUEST_ENTITY_TOO_LARGE') {
      return ctx.response.status(422).send({
        message: 'Uploaded file is too large, maximum file size is 25MB.',
        code: error.code,
      });
    }

    if (error.code === 'E_VALIDATION_ERROR' && Array.isArray(error.messages)) {
      const grouped: Record<string, string[]> = {};
      for (const msg of error.messages) {
        const field = _.snakeCase(msg.field ?? 'base');
        grouped[field] ??= [];
        grouped[field].push(msg.message);
      }
      return ctx.response.status(422).send({ errors: grouped });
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
    } catch {
      /* New Relic agent failure must not break error reporting */
    }
    return super.report(error, ctx);
  }
}
