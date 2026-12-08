import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DcbSpenseDecryptedDataType } from 'Contracts/types/DcbSpense';
import { DcbCustomerStatusEnum, DcbCustomerSubStatusEnum, DcbSpenseEventCategoryEnum } from 'Contracts/enums/DcbSpense';

export default class DcbTimeline extends BaseNumberIdModel {
  public static table = 'tbl_dcb_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public eventName: DcbCustomerStatusEnum | string | null;

  @column()
  public response: DcbSpenseDecryptedDataType;

  @column()
  public status: DcbCustomerStatusEnum | string;

  @column()
  public subStatus: DcbCustomerSubStatusEnum | string | null;

  @column()
  public eventCategory: DcbSpenseEventCategoryEnum;

  @column()
  public isSummaryProcessed: boolean;
}
