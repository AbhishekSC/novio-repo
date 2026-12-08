import { beforeCreate, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import BaseNumberIdModel from './BaseNumberIdModel';

export type DiscoverySessionMetaType = Partial<{
  deviceData: {
    platform?: string;
    osVersion?: string;
    deviceModel?: string;
    appVersion?: string;
  };
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}>;

export default class DiscoverySession extends BaseNumberIdModel {
  public static table = 'tbl_discovery_sessions';

  @column()
  public token: string;

  @column()
  public deviceHash: string;

  @column()
  public deviceId: string;

  @column()
  public isRegistered: boolean;

  @column()
  public customerId: number | null;

  @column()
  public meta: DiscoverySessionMetaType;

  @column.dateTime()
  public expiresAt: DateTime;

  @beforeCreate()
  public static async generateToken(model: DiscoverySession): Promise<void> {
    const prefix = 'DS_';
    model.token = `${prefix}${Utils.uniqueString()}`;
  }

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }

  public isExpired(): boolean {
    return DateTime.now() > this.expiresAt;
  }
}
