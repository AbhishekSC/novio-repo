import { column } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class EmailTemplate extends BaseNumberIdModel {
  public static table = 'tbl_email_templates';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column({ prepare: (value: string) => value.toUpperCase() })
  public name: EmailTemplateEnum;

  @column()
  public isActive: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
