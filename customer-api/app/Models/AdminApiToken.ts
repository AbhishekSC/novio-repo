import { DateTime } from 'luxon';
import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import Admin from 'App/Models/Admin';
import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';

export default class AdminApiToken extends BaseNumberIdModel {
  public static table = 'tbl_admin_api_tokens';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public adminId: number;

  @belongsTo(() => Admin)
  public admin: BelongsTo<typeof Admin>;

  @column()
  public type: string;

  @column()
  public token: string;

  @column()
  public name: string;

  @column()
  public expiresAt: DateTime;
}
