import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';
import env from '#start/env';
import AuthorizationException from '#exceptions/authorization_exception';

// Ported from customer-api's app/Middleware/OnArrivalWebhookAuth.ts (the
// OnArrivalApiKeyAuth class, registered under both onArrivalApiKeyAuth and
// onArrivalWebhookAuth aliases there) — same shared-secret check, now that
// OnArrival calls reward-service directly for these routes instead of via
// customer-api. Assumes the real API gateway (not yet built) will sit in
// front of this in production and do real customer/partner auth; this
// middleware only re-verifies OnArrival's own shared secret, same trust
// model the original had.
export default class OnArrivalApiKeyAuthMiddleware {
  public async handle({ request }: HttpContext, next: NextFn) {
    const apiKey = request.header('x-api-key');
    const expected = env.get('ON_ARRIVAL_WEBHOOK_SECRET').release();

    if (!apiKey || !expected || apiKey !== expected) {
      throw new AuthorizationException('Invalid API key');
    }

    await next();
  }
}
