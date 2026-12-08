import UpiWebhookLog from '#models/upi_webhook_log';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateUpiWebhookLogsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(UpiWebhookLog.table, (table) => {
      table.string(UpiWebhookLog.columnName('id')).primary();
      table.string(UpiWebhookLog.columnName('transactionId')).index();
      table.string(UpiWebhookLog.columnName('urlType')).index();
      table.jsonb(UpiWebhookLog.columnName('responseEncrypted'));
      table.boolean(UpiWebhookLog.columnName('processed')).defaultTo(false);
      table.timestamp(UpiWebhookLog.columnName('processedAt'), { useTz: true });
      table.boolean(UpiWebhookLog.columnName('error')).index().defaultTo(false);
      table.timestamp(UpiWebhookLog.columnName('errorAt'), { useTz: true });
      table.text(UpiWebhookLog.columnName('errorDetails'));
      table.boolean(UpiWebhookLog.columnName('isTransactionProcessed')).defaultTo(false);
      table.integer(UpiWebhookLog.columnName('retryCount')).defaultTo(0);
      table.jsonb(UpiWebhookLog.columnName('response'));
      table.timestamp(UpiWebhookLog.columnName('createdAt'), { useTz: true }).notNullable();
      table.timestamp(UpiWebhookLog.columnName('updatedAt'), { useTz: true }).notNullable();
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(UpiWebhookLog.table);
  }
}
