import { HasOne, column, hasOne } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum } from 'Contracts/enums/SbmSpense';
import Customer from './Customer';

export default class SbmCustomerTimeline extends BaseNumberIdModel {
  public static table = 'tbl_sbm_customer_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @hasOne(() => Customer)
  public customer: HasOne<typeof Customer>;

  @column()
  public status: CredilioGildStatusEnum;

  @column()
  public subStatus: CredilioGildSubStatusEnum | null;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public meta: any;
}
