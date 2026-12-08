import { column } from '@ioc:Adonis/Lucid/Orm';
import Utils from 'App/Utils/Utils';
import { WhatsappTemplateEnum } from 'Contracts/enums/WhatsappTemplateEnum';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class WhatsappTemplate extends BaseNumberIdModel {
  public static table = 'tbl_whatsapp_templates';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column({ prepare: (value: string) => value.toUpperCase() })
  public name: WhatsappTemplateEnum;

  @column({ prepare: (value: string) => value.toUpperCase() })
  public templateId: string;

  @column()
  public text: string;

  @column()
  public isActive: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
