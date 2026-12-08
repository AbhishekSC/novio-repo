import { BelongsTo, afterFetch, afterFind, afterSave, afterUpdate, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { AccessControlObjectType } from 'Contracts/types/Core';
import Role from './Role';

export default class Admin extends BaseNumberIdModel {
  public static table = 'tbl_admins';

  @column()
  public fullName: string;

  @column()
  public gender: string;

  @column()
  public email: string;

  @column()
  public mobile: number;

  @column()
  public roleId: AdminRolesEnum;

  @belongsTo(() => Role)
  public role: BelongsTo<typeof Role>;

  @column()
  public accessModifiers: Partial<AccessControlObjectType> | null;

  @afterUpdate()
  @afterFetch()
  @afterSave()
  @afterFind()
  public static async defaultLoadRole(admin: Admin): Promise<void> {
    await admin?.load?.('role');
  }
}
