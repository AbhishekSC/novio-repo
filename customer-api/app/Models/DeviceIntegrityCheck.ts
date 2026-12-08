import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';

export default class DeviceIntegrityCheck extends BaseNumberIdModel {
  public static table = 'tbl_device_integrity_checks';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public deviceId: string;

  @column()
  public deviceDetails: Record<string, unknown>;

  @column()
  public integrityToken: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public integrityCheckResponse: any;

  @column()
  public integrityCheckDateTime: DateTime;
}
