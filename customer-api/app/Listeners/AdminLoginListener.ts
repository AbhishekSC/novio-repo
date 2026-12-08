import { EventsList } from '@ioc:Adonis/Core/Event';
import { DateTime } from 'luxon';
import AdminApiToken from 'App/Models/AdminApiToken';
import Env from '@ioc:Adonis/Core/Env';

export default class AdminLoginListener {
  public async handleLoginExpiry(options: EventsList['admin:login_expiry']): Promise<void> {
    const lastLogin = await AdminApiToken.query()
      .where('adminId', options.adminId)
      .orderBy('createdAt', 'desc')
      .first();

    const adminTokenExpiryInMinutes = (Env.get('ADMIN_AUTH_TOKEN_EXPIRY_HOURS') ?? 1) * 60;
    if (lastLogin) {
      if (!lastLogin.updatedAt) {
        lastLogin.expiresAt = DateTime.now().plus({ minutes: adminTokenExpiryInMinutes }).toLocal();
        await lastLogin.save();
      } else {
        const checkMinutes = adminTokenExpiryInMinutes / 6;
        const diffInMinutes = DateTime.now().diff(lastLogin.updatedAt, 'minutes').minutes;

        if (Math.abs(diffInMinutes) > checkMinutes) {
          lastLogin.expiresAt = DateTime.now().plus({ minutes: adminTokenExpiryInMinutes }).toLocal();
          await lastLogin.save();
        }
      }
    }
  }
}
