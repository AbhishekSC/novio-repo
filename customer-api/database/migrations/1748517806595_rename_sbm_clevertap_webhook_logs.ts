import BaseSchema from '@ioc:Adonis/Lucid/Schema';

export default class RenameSbmClevertapWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(`ALTER TABLE tbl_sbm_clevertap_webhook_logs RENAME TO tbl_sbm_singular_webhook_logs`);
  }

  public async down(): Promise<void> {
    await this.raw(`ALTER TABLE tbl_sbm_singular_webhook_logs RENAME TO tbl_sbm_clevertap_webhook_logs`);
  }
}
