import { column, beforeSave } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.js';
import { type SmsTemplateEnum } from '#contracts/enums/sms_template';

/**
 * SMS template catalogue. `text` is an Edge string rendered with the message
 * params; `dltTemplateId` is the DLT-registered template id sent to the
 * provider. Mirrors customer-api `app/Models/SmsTemplate.ts`.
 */
export default class SmsTemplate extends BaseEnhancedModel {
  public static readonly table = 'tbl_sms_templates';

  @column()
  declare name: SmsTemplateEnum;

  @column()
  declare dltTemplateId: string;

  @column()
  declare text: string;

  @column()
  declare isActive: boolean;

  @beforeSave()
  public static uppercaseName(template: SmsTemplate): void {
    if (template.name) {
      template.name = template.name.toUpperCase() as SmsTemplateEnum;
    }
  }
}
