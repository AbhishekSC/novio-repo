import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';

export default class IobCustomerTimeline extends BaseNumberIdModel {
  public static table = 'tbl_iob_customer_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public customerId: number;

  @column()
  public iobCustomerDetailId: number;

  @column()
  public status: IobStatusEnum;

  @column()
  public subStatus: IobSubStatusEnum | null;
}
