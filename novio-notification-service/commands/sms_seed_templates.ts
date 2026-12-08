import { BaseCommand } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import { SmsTemplateEnum } from '#contracts/enums/sms_template';
import SmsTemplate from '#models/sms_template';

type SeedRow = {
  name: SmsTemplateEnum;
  dltTemplateId: string;
  text: string;
  isActive?: boolean;
};

/**
 * Upserts the SMS template catalogue into `tbl_sms_templates`. `dltTemplateId`
 * must match the template registered on the DLT portal. Run with
 * `node ace sms:seed-templates`.
 */
const TEMPLATES: SeedRow[] = [
  {
    name: SmsTemplateEnum.CUSTOMER_APP_CC_AUTO_LOGIN,
    dltTemplateId: 'DLT_APP_CC_AUTO_LOGIN',
    text: '{{ otp }} is your OTP to log in to the novio app. Valid for 10 minutes. Do not share. {{ hashCode }}',
    isActive: true,
  },
  {
    name: SmsTemplateEnum.CUSTOMER_ADMIN_LOGIN,
    dltTemplateId: 'DLT_ADMIN_LOGIN',
    text: '{{ otp }} is your OTP to log in to the novio admin console. Valid for 10 minutes. Do not share.',
    isActive: true,
  },
];

export default class SmsSeedTemplates extends BaseCommand {
  static readonly commandName = 'sms:seed-templates';

  static readonly description = 'Upsert the SMS template catalogue';

  static readonly options: CommandOptions = {
    startApp: true,
  };

  async run(): Promise<void> {
    for (const row of TEMPLATES) {
      const existing = await SmsTemplate.findOne({ name: row.name });
      if (existing) {
        await existing
          .merge({
            dltTemplateId: row.dltTemplateId,
            text: row.text,
            isActive: row.isActive ?? true,
          })
          .save();
        this.logger.info(`updated ${row.name}`);
      } else {
        await SmsTemplate.create({ ...row, isActive: row.isActive ?? true });
        this.logger.info(`created ${row.name}`);
      }
    }
    this.logger.success(`seeded ${TEMPLATES.length} template(s)`);
  }
}
