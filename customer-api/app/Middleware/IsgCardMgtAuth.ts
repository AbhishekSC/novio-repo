import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Env from '@ioc:Adonis/Core/Env';
import AuthorizationException from 'App/Exceptions/AuthorizationException';

export default class IsgCardMgtAuth {
  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const apiKey = request.header('x-api-key');

    if (!apiKey) {
      throw new AuthorizationException('Unauthorized access!!!');
    }

    const expectedToken = Env.get('ISG_CALLBACK_AUTH_TOKEN');

    if (apiKey !== expectedToken) {
      throw new AuthorizationException('Unauthorized access!!!');
    }

    await next();
  }
}
