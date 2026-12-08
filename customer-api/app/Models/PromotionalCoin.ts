import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';

export default class PromotionalCoin extends BaseNumberIdModel {
  public static table = 'tbl_promotional_coins';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public source: string;

  @column()
  public customerId: number;

  @column()
  public mobileNumber: number;

  @column()
  public rewardPoints: number;

  @column.date()
  public endDate: DateTime;

  @column()
  public displayMessage: string;

  @column()
  public isNotified: boolean;
}
