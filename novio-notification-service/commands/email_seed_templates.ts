import { BaseCommand } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import { EmailTemplateEnum } from '#contracts/enums/email_template';
import EmailTemplate from '#models/email_template';

/**
 * Upserts the email template catalogue into `tbl_email_templates` (name +
 * isActive). The subject/body live as Edge/MJML files under
 * `resources/views/emails/<kebab-name>/`. Run with
 * `node ace email:seed-templates`.
 */
export default class EmailSeedTemplates extends BaseCommand {
  static readonly commandName = 'email:seed-templates';

  static readonly description = 'Upsert the email template catalogue';

  static readonly options: CommandOptions = {
    startApp: true,
  };

  async run(): Promise<void> {
    const names = Object.values(EmailTemplateEnum);
    for (const name of names) {
      const existing = await EmailTemplate.findOne({ name });
      if (existing) {
        continue;
      }
      await EmailTemplate.create({ name, isActive: true });
      this.logger.info(`created ${name}`);
    }
    this.logger.success(`catalogue has ${names.length} template(s)`);
  }
}
