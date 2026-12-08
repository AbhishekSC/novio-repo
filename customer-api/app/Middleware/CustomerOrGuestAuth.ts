import { AuthenticationException } from '@adonisjs/auth/build/standalone';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import DiscoverySession from 'App/Models/DiscoverySession';
import { DateTime } from 'luxon';

export default class CustomerOrGuestAuthMiddleware {
  protected redirectTo = '/login';

  protected async authenticateDiscoveryToken({ request }: HttpContextContract, token: string): Promise<boolean> {
    if (!token.startsWith('DS_')) {
      return false;
    }

    const discoverySession = await DiscoverySession.query()
      .where('token', token)
      .where('expiresAt', '>', DateTime.now().toSQL() as string)
      .first();

    if (!discoverySession) {
      return false;
    }

    request.discoverySession = {
      token: token,
      isDiscoveryUser: true,
      session: discoverySession,
    };

    return true;
  }

  protected async authenticateCustomerToken(auth: HttpContextContract['auth']): Promise<boolean> {
    const guard = 'api';
    const isAuthenticated = await auth.use(guard).check();
    const meta = auth.use(guard).token?.meta?.meta;

    if (isAuthenticated && !meta?.agentId && !meta?.partnerId) {
      auth.defaultGuard = guard;
      return true;
    }

    return false;
  }

  public async handle(ctx: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const { auth, request } = ctx;

    const authHeader = request.header('Authorization');
    if (!authHeader) {
      throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS', 'api', this.redirectTo);
    }

    const token = authHeader.replace('Bearer ', '').trim();

    const isDiscoveryToken = await this.authenticateDiscoveryToken(ctx, token);
    if (isDiscoveryToken) {
      await next();
      return;
    }

    const isCustomerToken = await this.authenticateCustomerToken(auth);
    if (isCustomerToken) {
      await next();
      return;
    }

    throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS', 'api', this.redirectTo);
  }
}
