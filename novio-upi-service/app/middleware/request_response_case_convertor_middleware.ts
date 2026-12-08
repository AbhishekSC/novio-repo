// app/middleware/request_response_case_converter.ts
import CommonHelper from '#helpers/common';
import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';

export default class RequestResponseCaseConverterMiddleware {
  public async handle(ctx: HttpContext, next: NextFn): Promise<void> {
    const { params, request, response } = ctx;

    request.updateBody(CommonHelper.toCamelCase(request.all()));
    request.updateQs(CommonHelper.toCamelCase(params));

    if (this.canConvertCase(request)) {
      const originalSend = response.send.bind(response);

      response.send = (body: unknown): void => {
        if (body !== null && typeof body === 'object') {
          try {
            const cloned = structuredClone(body);
            const transformed = CommonHelper.toSnakeCase(cloned);
            return originalSend(transformed);
          } catch {
            // Fall through to original send if transformation fails
          }
        }
        return originalSend(body);
      };
    }

    await next();
  }

  private canConvertCase(request: HttpContext['request']): boolean {
    const routeIgnoreList = ['docs.specs'];
    return !request.matchesRoute(routeIgnoreList);
  }
}
