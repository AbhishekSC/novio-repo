import { column } from '@ioc:Adonis/Lucid/Orm';
import { DcbCustomerSummaryTimelineEnum, DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import BaseNumberIdModel from './BaseNumberIdModel';

export type CustomerDcbSummaryTimeLineEventDataType = {
  creditUtilization?: number;
};

export default class CustomerDcbSummaryTimeline extends BaseNumberIdModel {
  public static table = 'tbl_customer_dcb_summary_timelines';

  @column()
  public customerId: number;

  @column()
  public type: DcbCustomerSummaryTimelineEnum;

  @column()
  public event: DcbSpenseEventNameEnum;

  @column()
  public eventData: CustomerDcbSummaryTimeLineEventDataType;

  @column()
  public dcbTimelineId: number;
}
