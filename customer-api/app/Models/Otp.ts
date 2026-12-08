import { DateTime } from 'luxon';
import { beforeCreate, column } from '@ioc:Adonis/Lucid/Orm';
import Env from '@ioc:Adonis/Core/Env';

import BaseNumberIdModel from './BaseNumberIdModel';
import { OtpType } from 'Contracts/enums/Otp';

export default class Otp extends BaseNumberIdModel {
  public static table = 'tbl_otps';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public mobile: number;

  @column()
  public otp: number;

  @column()
  public type: OtpType;

  @column()
  public expiry: number;

  @column()
  public count: number;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;

  @beforeCreate()
  public static async setCount(model: Otp): Promise<void> {
    model.count = 1;
  }

  public isExpired(): boolean {
    return this.expiry < DateTime.local().toMillis();
  }

  public isCreatedToday(): boolean {
    const startOfTheDay = DateTime.local().startOf('day');
    const endOfTheDay = DateTime.local().endOf('day');
    return this.createdAt >= startOfTheDay && this.createdAt <= endOfTheDay;
  }

  public getOtpLimit(): number {
    return Env.get('OTP_REQUEST_LIMIT') || 3;
  }

  public hasLimitExceeded(): boolean {
    return this.count >= this.getOtpLimit();
  }
}
