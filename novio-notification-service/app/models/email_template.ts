import { column, beforeSave } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.js';
import { type EmailTemplateEnum } from '#contracts/enums/email_template';

/**
 * Email template catalogue: name + `isActive` kill switch only. The actual
 * subject/body live as Edge/MJML files under `resources/views/emails/`.
 * Mirrors customer-api `app/Models/EmailTemplate.ts`.
 */
export default class EmailTemplate extends BaseEnhancedModel {
  public static readonly table = 'tbl_email_templates';

  @column()
  declare name: EmailTemplateEnum;

  @column()
  declare isActive: boolean;

  @beforeSave()
  public static uppercaseName(template: EmailTemplate): void {
    if (template.name) {
      template.name = template.name.toUpperCase() as EmailTemplateEnum;
    }
  }
}
