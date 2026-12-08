import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import UpiWebhookEventLog from 'App/Models/UpiWebhookEventLog';

export default class extends BaseSchema {
  protected tableName = UpiWebhookEventLog.table;

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string(UpiWebhookEventLog.columnName('id'), 25).primary();
      table.bigInteger(UpiWebhookEventLog.columnName('customerId')).notNullable().index();
      table.string(UpiWebhookEventLog.columnName('upiTransactionId')).notNullable().index();
      table.jsonb(UpiWebhookEventLog.columnName('payload')).notNullable();
      table.boolean(UpiWebhookEventLog.columnName('processed')).notNullable().defaultTo(false).index();
      table.dateTime(UpiWebhookEventLog.columnName('processedAt')).nullable().index();
      table.boolean(UpiWebhookEventLog.columnName('error')).notNullable().defaultTo(false).index();
      table.dateTime(UpiWebhookEventLog.columnName('errorAt')).nullable().index();
      table.jsonb(UpiWebhookEventLog.columnName('errorDetails')).nullable();
      table.string(UpiWebhookEventLog.columnName('remarks'), 500).nullable();
      table.timestamp(UpiWebhookEventLog.columnName('createdAt')).index();
      table.timestamp(UpiWebhookEventLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
