import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  CustomerSummaryHistorySourceEnum,
  SpenseEventNamesEnum,
  ThresholdChangeStatusEnum,
} from 'Contracts/enums/SbmSpense';
import { DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import Utils from 'App/Utils/Utils';

export default class CustomerSummaryHistory extends BaseNumberIdModel {
  public static table = 'tbl_customer_summary_histories';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public event: SpenseEventNamesEnum | DcbSpenseEventNameEnum;

  @column()
  public key: string;

  @column()
  public oldValue: string;

  @column()
  public newValue: string;

  @column()
  public customerSpenseTimelineId: number;

  @column()
  public dcbTimelineId: number;

  @column()
  public source: CustomerSummaryHistorySourceEnum;

  @column()
  public thresholdChangeStatus: ThresholdChangeStatusEnum;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
