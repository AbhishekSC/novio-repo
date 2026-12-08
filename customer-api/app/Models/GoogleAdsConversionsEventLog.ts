import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class GoogleAdsConversionsEventLog extends BaseNumberIdModel {
  public static table = 'tbl_google_ads_conversions_event_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public eventName: string;

  @column()
  public gclId: string;

  @column()
  public conversionValue: number;

  @column()
  public lenderId: LenderEnum;
}
