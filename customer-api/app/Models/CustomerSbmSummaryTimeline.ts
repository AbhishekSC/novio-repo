import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CustomerSbmSummaryTimelineEnum, SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';

export type CustomerSbmSummaryTimeLineEventDataType = {
  creditUtilization?: number;
};

export default class CustomerSbmSummaryTimeline extends BaseNumberIdModel {
  public static table = 'tbl_customer_sbm_summary_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public type: CustomerSbmSummaryTimelineEnum;

  @column()
  public event: SpenseEventNamesEnum;

  @column()
  public eventData: CustomerSbmSummaryTimeLineEventDataType;

  @column()
  public customerSpenseTimelineId: number;
}
