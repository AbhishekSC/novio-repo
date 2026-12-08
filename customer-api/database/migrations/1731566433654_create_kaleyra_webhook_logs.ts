import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import KaleyraWebhookLog from 'App/Models/KaleyraWebhookLog';

export default class CreateKaleyraWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(KaleyraWebhookLog.table, (table) => {
      table.string(KaleyraWebhookLog.columnName('id'), 50).primary();
      table.jsonb(KaleyraWebhookLog.columnName('response')).notNullable();
      table.boolean(KaleyraWebhookLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(KaleyraWebhookLog.columnName('processedAt'));
      table.boolean(KaleyraWebhookLog.columnName('error')).defaultTo(false).index();
      table.dateTime(KaleyraWebhookLog.columnName('errorAt'));
      table.text(KaleyraWebhookLog.columnName('errorDetails'));
      table.integer(KaleyraWebhookLog.columnName('retryCount')).index();

      table.dateTime(KaleyraWebhookLog.columnName('createdAt')).index();
      table.dateTime(KaleyraWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(KaleyraWebhookLog.table);
  }
}
