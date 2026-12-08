import { type HttpContext } from '@adonisjs/core/http';
import { type NextFn } from '@adonisjs/core/types/http';
import CommonHelper from '#helpers/common';

export default class SnakeCaseResponseMiddleware {
  async handle(ctx: HttpContext, next: NextFn): Promise<void> {
    await next();

    const body = ctx.response.getBody();
    if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
      if (Array.isArray(body)) {
        ctx.response.send(
          body.map((item) =>
            item && typeof item === 'object' ? CommonHelper.toSnakeCase(item as Record<string, unknown>, false) : item,
          ),
        );
      } else {
        ctx.response.send(CommonHelper.toSnakeCase(body as Record<string, unknown>, false));
      }
    }
  }
}
