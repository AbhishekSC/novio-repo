import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';

export default class CreateOliveWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OliveUpiWebhookLog.table, (table) => {
      table.bigInteger(OliveUpiWebhookLog.columnName('id')).primary();
      table.bigInteger(OliveUpiWebhookLog.columnName('customerId')).index();
      table.string(OliveUpiWebhookLog.columnName('transactionType'), 50).index();
      table.string(OliveUpiWebhookLog.columnName('transactionId'), 64).index();
      table.jsonb(OliveUpiWebhookLog.columnName('responseEncrypted'));
      table.jsonb(OliveUpiWebhookLog.columnName('response'));
      table.boolean(OliveUpiWebhookLog.columnName('processed')).defaultTo(false);
      table.dateTime(OliveUpiWebhookLog.columnName('processedAt'));
      table.boolean(OliveUpiWebhookLog.columnName('error')).defaultTo(false).index();
      table.dateTime(OliveUpiWebhookLog.columnName('errorAt'));
      table.string(OliveUpiWebhookLog.columnName('errorDetails'));
      table.integer(OliveUpiWebhookLog.columnName('retryCount')).defaultTo(0);

      table.datetime(OliveUpiWebhookLog.columnName('createdAt')).index().notNullable();
      table.datetime(OliveUpiWebhookLog.columnName('updatedAt')).index().notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OliveUpiWebhookLog.table);
  }
}
