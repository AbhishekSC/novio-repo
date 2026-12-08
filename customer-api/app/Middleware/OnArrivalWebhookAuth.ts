import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Config from '@ioc:Adonis/Core/Config';
import AuthorizationException from 'App/Exceptions/AuthorizationException';
import { OnArrivalConfig } from 'config/onArrival';

export default class OnArrivalApiKeyAuth {
  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const apiKey = request.header('x-api-key');

    const config: OnArrivalConfig = Config.get('onArrival');

    if (!apiKey || apiKey !== config.webhookApiKey) {
      throw new AuthorizationException('Invalid API key');
    }

    await next();
  }
}
