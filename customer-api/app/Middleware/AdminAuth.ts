import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { AuthenticationException } from '@adonisjs/auth/build/standalone';
import Event from '@ioc:Adonis/Core/Event';

export default class AdminAuthMiddleware {
  protected redirectTo = '/login';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async authenticate(auth: HttpContextContract['auth']): Promise<boolean> {
    const guard = 'admin';
    const isAuthenticated = await auth.use(guard).check();
    if (isAuthenticated) {
      auth.defaultGuard = guard;
      return true;
    }

    throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS', guard, this.redirectTo);
  }

  public async handle({ auth }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    await this.authenticate(auth);
    Event.emit('admin:login_expiry', { adminId: auth.user.id });
    await next();
  }
}
