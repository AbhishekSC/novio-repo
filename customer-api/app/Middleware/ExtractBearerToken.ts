import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

/**
 * Middleware to extract bearer token from Authorization header
 * and attach it to the request object for easy access
 */
export default class ExtractBearerToken {
  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const authHeader = request.header('Authorization');

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      if (token) {
        request.bearerToken = token;
      }
    }

    await next();
  }
}
