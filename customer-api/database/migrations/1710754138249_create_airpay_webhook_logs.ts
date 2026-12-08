import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';

export default class CreateAirpayWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PaymentWebhookLog.table, (table) => {
      table.string(PaymentWebhookLog.columnName('id'), 50).primary();
      table.jsonb(PaymentWebhookLog.columnName('response')).notNullable();
      table.boolean(PaymentWebhookLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(PaymentWebhookLog.columnName('processedAt'));
      table.boolean(PaymentWebhookLog.columnName('error')).defaultTo(false).index();
      table.dateTime(PaymentWebhookLog.columnName('errorAt'));
      table.string(PaymentWebhookLog.columnName('errorDetails'));
      table.integer(PaymentWebhookLog.columnName('retryCount')).index();

      table.dateTime(PaymentWebhookLog.columnName('createdAt')).index();
      table.dateTime(PaymentWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PaymentWebhookLog.table);
  }
}
