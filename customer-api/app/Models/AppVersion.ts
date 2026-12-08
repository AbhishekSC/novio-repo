import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { AppPlatform } from 'Contracts/enums/Core';

export enum AppType {
  CUSTOMER = 'CUSTOMER',
}

export default class AppVersion extends BaseNumberIdModel {
  public static table = 'tbl_app_versions';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static UPDATE_MANDATORY_SKIP_COUNT = 3;

  @column()
  public type: AppType;

  @column()
  public platform: AppPlatform;

  @column()
  public version: string;

  @column()
  public versionNumber: number;

  @column()
  public mandatory: boolean;
}
