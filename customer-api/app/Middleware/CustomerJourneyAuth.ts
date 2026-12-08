import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { AuthenticationException } from '@adonisjs/auth/build/standalone';

export default class CustomerJourneyAuthMiddleware {
  protected redirectTo = '/login';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async authenticateRegistrationToken(auth: HttpContextContract['auth']): Promise<boolean> {
    const guard = 'customerRegistration';
    const isAuthenticated = await auth.use(guard).check();
    const meta = auth.use(guard).token?.meta?.meta;
    if (isAuthenticated && !meta?.agentId && !meta?.partnerId) {
      auth.defaultGuard = guard;
      return true;
    }
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async authenticateLoginToken(auth: HttpContextContract['auth']): Promise<boolean> {
    const guard = 'api';
    const isAuthenticated = await auth.use(guard).check();
    const meta = auth.use(guard).token?.meta?.meta;
    if (isAuthenticated && !meta?.agentId && !meta?.partnerId) {
      auth.defaultGuard = guard;
      return true;
    }

    throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS', guard, this.redirectTo);
  }

  public async handle({ auth }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const isRegistrationTokenAuthenticated = await this.authenticateRegistrationToken(auth);
    if (!isRegistrationTokenAuthenticated) {
      await this.authenticateLoginToken(auth);
    }
    await next();
  }
}
