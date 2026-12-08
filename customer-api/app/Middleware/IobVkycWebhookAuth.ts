import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { DateTime } from 'luxon';
import AuthorizationException from 'App/Exceptions/AuthorizationException';
import IobVkycWebhookToken from 'App/Models/IobVkycWebhookToken';

export default class IobVkycWebhookAuth {
  private async authenticate(request: HttpContextContract['request']): Promise<boolean> {
    const authHeader = request.header('authorization');

    if (!authHeader) {
      return false;
    }

    const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;

    if (!token) {
      return false;
    }

    const tokenRecord = await IobVkycWebhookToken.findBy('token', token);

    if (!tokenRecord) {
      return false;
    }

    if (tokenRecord.expiresAt.toMillis() < DateTime.now().toMillis()) {
      return false;
    }

    return true;
  }

  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const isAuthorized = await this.authenticate(request);
    if (!isAuthorized) {
      throw new AuthorizationException('Unauthorized access!!!');
    }
    await next();
  }
}
