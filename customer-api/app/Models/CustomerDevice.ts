import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import { AppPlatform } from 'Contracts/enums/Core';

export interface DeviceInfo {
  ip: string;
  simSlot: string;
  deviceId: string;
  model?: string;
  brand?: string;
  imei?: number;
  osVersion?: string;
  location?: {
    lat: string;
    lng: string;
  };
  manufacturer?: string;
  os?: string;
  appVersion?: string;
}

export default class CustomerDevice extends BaseNumberIdModel {
  public static table = 'tbl_customer_devices';

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public token: string;

  @column()
  public deviceId: string;

  @column()
  public platform: AppPlatform;

  @column()
  public deviceInfo: DeviceInfo;

  @column()
  public androidId: string;

  @column()
  public androidSetId: string;

  @column()
  public androidAdvId: string;

  @column()
  public appsFlyerId: string;

  @column()
  public appInstanceId: string;
}
