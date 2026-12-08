import type { HttpContext } from '@adonisjs/core/http';
import AuthorizationException from '#exceptions/authorization_exception';
import env from '#start/env';
/**
 * Auth middleware is used authenticate HTTP requests and deny
 * access to unauthenticated users.
 */

export default class AuthMiddleware {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async handle({ request }: HttpContext, next: () => Promise<void>): Promise<any> {
    const apiKey = request.header('x-api-key');

    if (!apiKey || apiKey !== env.get('API_KEY').release()) {
      throw new AuthorizationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS');
    }

    await next();
  }
}
