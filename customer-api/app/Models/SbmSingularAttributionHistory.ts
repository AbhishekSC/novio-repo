import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';

export default class SbmSingularAttributionHistory extends BaseNumberIdModel {
  public static table = 'tbl_sbm_singular_attribution_histories';

  @column()
  public customerId: number;

  @column()
  public utmSource: string;

  @column()
  public utmCampaign: string;

  @column()
  public referrer: string;

  @column()
  public assignmentDate: DateTime;

  @column()
  public source: AttributionSourceEnum;
}
