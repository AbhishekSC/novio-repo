import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Admin from './Admin';
import Customer from './Customer';
import { RetentionChannelEnum } from 'Contracts/enums/Admin';

export default class AdminCustomerRetentionLog extends BaseNumberIdModel {
  public static table = 'tbl_admin_customer_retention_logs';

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public adminId: number;

  @belongsTo(() => Admin)
  public admin: BelongsTo<typeof Admin>;

  @column()
  public ipAddress: string;

  @column()
  public retentionChannel: RetentionChannelEnum;
}
