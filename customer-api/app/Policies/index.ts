import { BasePolicy } from '@ioc:Adonis/Addons/Bouncer';
import Admin from 'App/Models/Admin';
import { AdminRolesEnum } from 'Contracts/enums/Core';

export default class AdminDefaultPolicy extends BasePolicy {
  protected async before(user: Admin | null): Promise<boolean | undefined> {
    const admin = await Admin.find(user?.id);

    if (admin?.roleId === AdminRolesEnum.ADMIN) {
      return true;
    }

    return !admin || !Object.keys(AdminRolesEnum).includes(admin.roleId) ? false : undefined;
  }
}
