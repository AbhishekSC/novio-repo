import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CleverTapWebhookLog from 'App/Models/CleverTapWebhookLog';

export default class CreateCleverTapWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CleverTapWebhookLog.table, (table) => {
      table.bigInteger(CleverTapWebhookLog.columnName('id')).primary();
      table.string(CleverTapWebhookLog.columnName('eventName'));
      table.jsonb(CleverTapWebhookLog.columnName('payload'));
      table.jsonb(CleverTapWebhookLog.columnName('params'));
      table.string(CleverTapWebhookLog.columnName('customerCode'), 50);
      table.string(CleverTapWebhookLog.columnName('remark'));
      table.boolean(CleverTapWebhookLog.columnName('processed'));
      table.dateTime(CleverTapWebhookLog.columnName('processedAt'));
      table.boolean(CleverTapWebhookLog.columnName('error'));
      table.dateTime(CleverTapWebhookLog.columnName('errorAt'));
      table.integer(CleverTapWebhookLog.columnName('retryCount'));
      table.dateTime(CleverTapWebhookLog.columnName('createdAt'));
      table.dateTime(CleverTapWebhookLog.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CleverTapWebhookLog.table);
  }
}
