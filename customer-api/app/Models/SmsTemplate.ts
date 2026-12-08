import { column } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class SmsTemplate extends BaseNumberIdModel {
  public static table = 'tbl_sms_templates';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column({ prepare: (value: string) => value.toUpperCase() })
  public name: string;

  @column()
  public text: string;

  @column()
  public dltTemplateId: string;

  @column()
  public isActive: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
