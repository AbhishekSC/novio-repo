import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class DeviceBlockList extends BaseNumberIdModel {
  public static table = 'tbl_device_block_lists';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public deviceId: string;

  @column()
  public deviceDetails: Record<string, unknown>;
}
