import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DeviceInfo } from './CustomerDevice';
import Customer from './Customer';
import { AppPlatform } from 'Contracts/enums/Core';

export default class CustomerDeviceHistory extends BaseNumberIdModel {
  public static table = 'tbl_customer_device_history';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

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
