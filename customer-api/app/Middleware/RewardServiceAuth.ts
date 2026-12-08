import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { AuthenticationException } from '@adonisjs/auth/build/standalone';
import Env from '@ioc:Adonis/Core/Env';

// First incoming call from novio-reward-service -> customer-api: the
// assignment worker requesting a payment-gateway refund after voucher
// fulfillment fails. Reuses the same shared secret customer-api already
// sends as REWARD_SERVICE_API_KEY when calling reward-service, since it's
// the one trust boundary between these two specific services either way.
export default class RewardServiceAuth {
  public async handle(ctx: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const apiKey = ctx.request.header('x-api-key');
    if (apiKey !== Env.get('REWARD_SERVICE_API_KEY')) {
      throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS');
    }
    await next();
  }
}
