import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

import BaseNumberIdModel from './BaseNumberIdModel';
import Mobile from './Mobile';

export default class CustomerApiToken extends BaseNumberIdModel {
  public static table = 'tbl_customer_api_tokens';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public mobileId: number;

  @belongsTo(() => Mobile)
  public mobile: BelongsTo<typeof Mobile>;

  @column()
  public type: string;

  @column()
  public token: string;

  @column()
  public name: string;

  @column()
  public expiresAt: DateTime;
}
