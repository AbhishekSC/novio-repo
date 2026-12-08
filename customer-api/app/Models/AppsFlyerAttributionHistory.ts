import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { LenderEnum } from 'Contracts/enums/Lender';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';

export default class AppsFlyerAttributionHistory extends BaseNumberIdModel {
  public static table = 'tbl_apps_flyer_attribution_histories';

  @column()
  public customerId: number;

  @column()
  public lenderId: LenderEnum;

  @column()
  public utmSource: string;

  @column()
  public utmCampaign: string;

  @column()
  public referrer: string;

  @column()
  public assignmentDate: DateTime;

  @column()
  public source: Exclude<AttributionSourceEnum, AttributionSourceEnum.REFER_EARN>;
}
