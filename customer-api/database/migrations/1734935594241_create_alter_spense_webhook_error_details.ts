import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';

export default class AlterSpenseWebhookLogErrorDetail extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SpenseWebhookLog.table, (table) => {
      table.text(SpenseWebhookLog.columnName('errorDetails')).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SpenseWebhookLog.table, (table) => {
      table.string(SpenseWebhookLog.columnName('errorDetails'), 255).notNullable().alter();
    });
  }
}
