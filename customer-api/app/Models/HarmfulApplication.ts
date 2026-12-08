import { column } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';
import { SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class HarmfulApplication extends BaseNumberIdModel {
  public static table = 'tbl_harmful_applications';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public applicationId: string;

  @column()
  public action: SecurityActionEnum;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
