import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobWebhookLog from 'App/Models/IobWebhookLog';

export default class CreateTblIobWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobWebhookLog.table, (table) => {
      table.bigIncrements(IobWebhookLog.columnName('id')).primary();
      table.jsonb(IobWebhookLog.columnName('response'));
      table.jsonb(IobWebhookLog.columnName('decryptedResponse'));
      table.bigInteger(IobWebhookLog.columnName('customerId')).unsigned().index();
      table.boolean(IobWebhookLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(IobWebhookLog.columnName('processedAt'));
      table.boolean(IobWebhookLog.columnName('error')).defaultTo(false).index();
      table.dateTime(IobWebhookLog.columnName('errorAt'));
      table.text(IobWebhookLog.columnName('errorDetails'));
      table.integer(IobWebhookLog.columnName('retryCount')).defaultTo(0).index();
      table.text(IobWebhookLog.columnName('remark'));

      table.dateTime(IobWebhookLog.columnName('createdAt')).index();
      table.dateTime(IobWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobWebhookLog.table);
  }
}
