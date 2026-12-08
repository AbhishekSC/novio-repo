import { column, beforeSave } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.js';
import { WhatsappTemplateEnum } from '#contracts/enums/whatsapp_template';

/**
 * WABA template catalogue. `text` is an Edge string rendered with the message
 * params to produce the audit-log body (the vendor renders its own approved
 * template from `templateId` + `parameterValues`). Mirrors customer-api
 * `app/Models/WhatsappTemplate.ts`.
 */
export default class WhatsappTemplate extends BaseEnhancedModel {
  public static readonly table = 'tbl_whatsapp_templates';

  @column()
  declare name: WhatsappTemplateEnum;

  @column()
  declare templateId: string;

  @column()
  declare text: string;

  @column()
  declare isActive: boolean;

  @beforeSave()
  public static uppercaseKeys(template: WhatsappTemplate): void {
    if (template.name) {
      template.name = template.name.toUpperCase() as WhatsappTemplateEnum;
    }
    if (template.templateId) {
      template.templateId = template.templateId.toUpperCase();
    }
  }
}
