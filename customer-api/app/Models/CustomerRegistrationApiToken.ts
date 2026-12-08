import { belongsTo, column, BelongsTo } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

import BaseNumberIdModel from './BaseNumberIdModel';
import CustomerRegistration from './CustomerRegistration';

export default class CustomerRegistrationApiToken extends BaseNumberIdModel {
  public static table = 'tbl_customer_registration_api_tokens';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerRegistrationId: number;

  @belongsTo(() => CustomerRegistration)
  public customerRegistration: BelongsTo<typeof CustomerRegistration>;

  @column()
  public type: string;

  @column()
  public token: string;

  @column()
  public name: string;

  @column()
  public expiresAt: DateTime;
}
