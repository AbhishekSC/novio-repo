import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';

export default class CreateSpenseWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SpenseWebhookLog.table, (table) => {
      table.bigInteger(SpenseWebhookLog.columnName('id')).primary();
      table.bigInteger(SpenseWebhookLog.columnName('customerId')).index();

      table.jsonb(SpenseWebhookLog.columnName('response'));

      table.boolean(SpenseWebhookLog.columnName('processed')).defaultTo(false);
      table.dateTime(SpenseWebhookLog.columnName('processedAt'));

      table.boolean(SpenseWebhookLog.columnName('error')).defaultTo(false);
      table.dateTime(SpenseWebhookLog.columnName('errorAt'));
      table.string(SpenseWebhookLog.columnName('errorDetails'));

      table.integer(SpenseWebhookLog.columnName('retryCount')).defaultTo(0);
      table.string(SpenseWebhookLog.columnName('remark'));

      table.datetime(SpenseWebhookLog.columnName('createdAt')).index().notNullable();
      table.datetime(SpenseWebhookLog.columnName('updatedAt')).index().notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SpenseWebhookLog.table);
  }
}
