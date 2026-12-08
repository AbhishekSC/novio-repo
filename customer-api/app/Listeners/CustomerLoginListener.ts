import { EventsList } from '@ioc:Adonis/Core/Event';
import CustomerApiToken from 'App/Models/CustomerApiToken';
import Env from '@ioc:Adonis/Core/Env';
import { DateTime } from 'luxon';

export default class CustomerLoginListener {
  public async handleLoginExpiry(options: EventsList['customer:login_expiry']): Promise<void> {
    const lastLogin = await CustomerApiToken.query()
      .where('mobileId', options.mobileId)
      .orderBy('createdAt', 'desc')
      .first();

    const days = Number(Env.get('AUTH_TOKEN_EXPIRY_DAYS'));
    if (lastLogin) {
      if (!lastLogin.updatedAt) {
        lastLogin.expiresAt = DateTime.now().plus({ days }).toLocal();
        await lastLogin.save();
      } else {
        if (lastLogin.updatedAt) {
          const diffInDays = DateTime.now().diff(lastLogin.updatedAt, 'days').days;
          if (Math.abs(diffInDays) > 1) {
            lastLogin.expiresAt = DateTime.now().plus({ days }).toLocal();
            await lastLogin.save();
          }
        }
      }
    }
  }
}
