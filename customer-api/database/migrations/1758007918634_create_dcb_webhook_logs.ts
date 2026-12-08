import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbWebhookLog from 'App/Models/DcbWebhookLog';

export default class CreateDcbWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbWebhookLog.table, (table) => {
      table.bigInteger(DcbWebhookLog.columnName('id')).primary();
      table.bigInteger(DcbWebhookLog.columnName('customerId')).index();
      table.jsonb(DcbWebhookLog.columnName('decryptedResponse'));
      table.jsonb(DcbWebhookLog.columnName('response'));
      table.boolean(DcbWebhookLog.columnName('processed')).defaultTo(false);
      table.dateTime(DcbWebhookLog.columnName('processedAt'));
      table.boolean(DcbWebhookLog.columnName('error')).defaultTo(false);
      table.dateTime(DcbWebhookLog.columnName('errorAt'));
      table.string(DcbWebhookLog.columnName('errorDetails'));
      table.integer(DcbWebhookLog.columnName('retryCount')).defaultTo(0);
      table.string(DcbWebhookLog.columnName('remark'));

      table.datetime(DcbWebhookLog.columnName('createdAt')).index().notNullable();
      table.datetime(DcbWebhookLog.columnName('updatedAt')).index().notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbWebhookLog.table);
  }
}
