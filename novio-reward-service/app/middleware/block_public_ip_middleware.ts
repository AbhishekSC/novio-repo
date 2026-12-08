import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';
import CommonHelper from '#helpers/common';
import ForbiddenException from '#exceptions/forbidden_exception';

export default class BlockPublicIpMiddleware {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async handle({ request }: HttpContext, next: NextFn): Promise<any> {
    /**
     * Middleware logic goes here (before the next call)
     */
    const url = request.url();
    const shouldBlock = url.startsWith('/bureau-api');
    if (shouldBlock && !CommonHelper.isIpV4PrivateAddress(request.ip())) {
      throw new ForbiddenException('Access Denied');
    }
    await next();
  }
}
