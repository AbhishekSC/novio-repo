import type { HttpContext } from '@adonisjs/core/http';
import type { NextFn } from '@adonisjs/core/types/http';
import OnArrivalJwtService from '#services/onarrival_jwt_service';
import NovioApiClient from '#services/novio_api_client';
import AuthorizationException from '#exceptions/authorization_exception';

declare module '@adonisjs/core/http' {
  interface HttpContext {
    onArrivalCustomerId?: number;
  }
}

// Ported from customer-api's app/Middleware/OnArrivalJwtAuth.ts — same
// Bearer-token extraction, verification, and body.userId cross-check. The
// one real difference: this resolves customerCode -> numeric customerId via
// a bridge call (NovioApiClient.getCustomerByCode) instead of a local
// Customer.findBy, since reward-service doesn't own the Customer table.
export default class OnArrivalJwtAuthMiddleware {
  public async handle(ctx: HttpContext, next: NextFn) {
    const { request } = ctx;
    const authHeader = request.header('authorization');
    const token = authHeader?.replace(/^Bearer\s+/i, '');

    if (!token) {
      throw new AuthorizationException('Authorization token required');
    }

    const userDetails = await OnArrivalJwtService.extractUserFromToken(token);
    if (!userDetails) {
      throw new AuthorizationException('Invalid or expired token');
    }

    const customer = await NovioApiClient.getCustomerByCode(userDetails.customerCode);
    if (!customer) {
      throw new AuthorizationException('Customer not found');
    }

    const body = request.body();
    if (body.userId !== undefined && body.userId !== customer.code) {
      throw new AuthorizationException('User ID does not match authenticated user');
    }

    ctx.onArrivalCustomerId = customer.customerId;

    await next();
  }
}
