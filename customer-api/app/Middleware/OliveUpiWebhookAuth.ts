import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Env from '@ioc:Adonis/Core/Env';
import AuthorizationException from 'App/Exceptions/AuthorizationException';

export default class OliveUpiWebhookAuth {
  private get token(): string {
    return Env.get('OLIVE_WEBHOOK_API_TOKEN');
  }

  private authenticate(request: HttpContextContract['request']): boolean {
    const apiKey = request.header('x-api-key');
    return this.token === apiKey;
  }

  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const isAuthorized = this.authenticate(request);
    if (!isAuthorized) {
      throw new AuthorizationException('Unauthorized access!!!');
    }
    await next();
  }
}
