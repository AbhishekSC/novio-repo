import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EquenceWebhookLog from 'App/Models/EquenceWebhookLog';

export default class CreateEquenceWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(EquenceWebhookLog.table, (table) => {
      table.string(EquenceWebhookLog.columnName('id'), 50).primary();
      table.jsonb(EquenceWebhookLog.columnName('response')).notNullable();
      table.boolean(EquenceWebhookLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(EquenceWebhookLog.columnName('processedAt'));
      table.boolean(EquenceWebhookLog.columnName('error')).defaultTo(false).index();
      table.dateTime(EquenceWebhookLog.columnName('errorAt'));
      table.text(EquenceWebhookLog.columnName('errorDetails'));
      table.integer(EquenceWebhookLog.columnName('retryCount')).index();

      table.dateTime(EquenceWebhookLog.columnName('createdAt')).index();
      table.dateTime(EquenceWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(EquenceWebhookLog.table);
  }
}
