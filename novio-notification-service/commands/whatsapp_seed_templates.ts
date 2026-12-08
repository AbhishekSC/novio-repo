import { BaseCommand } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import { WhatsappTemplateEnum } from '#contracts/enums/whatsapp_template';
import WhatsappTemplate from '#models/whatsapp_template';

type SeedRow = {
  name: WhatsappTemplateEnum;
  templateId: string;
  text: string;
  isActive?: boolean;
};

/**
 * Upserts the WABA template catalogue into `tbl_whatsapp_templates`. This
 * service has no admin API, so template rows are managed here and applied with
 * `node ace whatsapp:seed-templates`. `templateId` must match the template
 * approved on the WABA account; `text` is the Edge body for the audit log.
 */
const TEMPLATES: SeedRow[] = [
  {
    name: WhatsappTemplateEnum.DUMMY,
    templateId: 'DUMMY',
    text: 'Hello {{ parameterValues[0] }}, this is a test WhatsApp message.',
    isActive: true,
  },
];

export default class WhatsappSeedTemplates extends BaseCommand {
  static readonly commandName = 'whatsapp:seed-templates';

  static readonly description = 'Upsert the WhatsApp (WABA) template catalogue';

  static readonly options: CommandOptions = {
    startApp: true,
  };

  async run(): Promise<void> {
    for (const row of TEMPLATES) {
      const existing = await WhatsappTemplate.findOne({ name: row.name });
      if (existing) {
        await existing
          .merge({
            templateId: row.templateId,
            text: row.text,
            isActive: row.isActive ?? true,
          })
          .save();
        this.logger.info(`updated ${row.name}`);
      } else {
        await WhatsappTemplate.create({
          ...row,
          isActive: row.isActive ?? true,
        });
        this.logger.info(`created ${row.name}`);
      }
    }
    this.logger.success(`seeded ${TEMPLATES.length} template(s)`);
  }
}
