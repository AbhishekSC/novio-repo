import { column } from '@ioc:Adonis/Lucid/Orm';
import { CustomerSplashScreenTypeEnum } from 'Contracts/enums/CustomerSplashScreenTypeEnum';
import { DateTime } from 'luxon';
import BaseStringIdModel from './BaseStringIdModel';

export default class CustomerSplashScreen extends BaseStringIdModel {
  public static table = 'tbl_customer_splash_screens';

  @column()
  public type: CustomerSplashScreenTypeEnum;

  @column()
  public name: string;

  @column()
  public url: string;

  @column()
  public duration: number;

  @column()
  public isActive: boolean;

  @column.dateTime()
  public startDate: DateTime;

  @column.dateTime()
  public endDate: DateTime;
}
