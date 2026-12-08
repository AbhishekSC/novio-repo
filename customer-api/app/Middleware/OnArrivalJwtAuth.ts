import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import JwtTokenService from 'App/Services/OnArrival/JwtTokenService';
import Customer from 'App/Models/Customer';
import AuthorizationException from 'App/Exceptions/AuthorizationException';

export default class OnArrivalJwtAuth {
  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const authHeader = request.header('authorization');
    const token = authHeader?.replace(/^Bearer\s+/i, '');

    if (!token) {
      throw new AuthorizationException('Authorization token required');
    }

    const userDetails = await JwtTokenService.extractUserFromToken(token);

    if (!userDetails) {
      throw new AuthorizationException('Invalid or expired token');
    }

    const customer = await Customer.findBy('code', userDetails.customerCode);

    if (!customer) {
      throw new AuthorizationException('Customer not found');
    }

    const body = request.body();
    if (body.userId !== undefined && body.userId !== customer.code) {
      throw new AuthorizationException('User ID does not match authenticated user');
    }

    request.customer = customer;
    request.onArrivalUserId = userDetails.userId;

    await next();
  }
}
