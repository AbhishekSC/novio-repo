import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { AuthenticationException } from '@adonisjs/auth/build/standalone';

export default class CustomerRegistrationMiddleware {
  protected redirectTo = '/login';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async authenticate(auth: HttpContextContract['auth']): Promise<boolean> {
    const guard = 'customerRegistration';
    const isAuthenticated = await auth.use(guard).check();
    const meta = auth.use(guard).token?.meta?.meta;
    if (isAuthenticated && !meta?.agentId && !meta?.partnerId) {
      auth.defaultGuard = guard;
      return true;
    }

    throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS', guard, this.redirectTo);
  }

  public async handle({ auth }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    await this.authenticate(auth);
    await next();
  }
}
