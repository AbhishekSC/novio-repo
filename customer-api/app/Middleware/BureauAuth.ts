import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { AuthenticationException } from '@adonisjs/auth/build/standalone';
import Env from '@ioc:Adonis/Core/Env';

export default class BureauAuth {
  public async handle(ctx: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const apiKey = ctx.request.header('x-api-key');
    if (apiKey !== Env.get('BUREAU_SERVICE_API_KEY')) {
      throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS');
    }
    await next();
  }
}
