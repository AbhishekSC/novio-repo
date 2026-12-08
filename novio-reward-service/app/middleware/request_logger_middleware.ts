import { type HttpContext } from '@adonisjs/core/http';
import { type NextFn } from '@adonisjs/core/types/http';
import logger from '@adonisjs/core/services/logger';

export default class RequestLoggerMiddleware {
  async handle(ctx: HttpContext, next: NextFn): Promise<void> {
    const start = Date.now();

    await next();

    const duration = Date.now() - start;
    const method = ctx.request.method();
    const url = ctx.request.url();
    const status = ctx.response.getStatus();

    logger.info(
      {
        method,
        url,
        status,
        duration,
        customerId: ctx.request.header('x-customer-id'),
      },
      `${method} ${url} ${status} ${duration}ms`,
    );
  }
}
