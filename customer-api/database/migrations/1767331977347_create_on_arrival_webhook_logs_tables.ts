import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OnArrivalWebhookLog from 'App/Models/OnArrivalWebhookLog';

export default class CreateOnArrivalWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OnArrivalWebhookLog.table, (table) => {
      table.bigIncrements(OnArrivalWebhookLog.columnName('id')).primary();
      table.bigInteger(OnArrivalWebhookLog.columnName('customerId')).index();
      table.bigInteger(OnArrivalWebhookLog.columnName('bookingTransactionId')).index();
      table.string(OnArrivalWebhookLog.columnName('onArrivalOrderId'), 100).index();
      table.string(OnArrivalWebhookLog.columnName('eventType'), 50).index();
      table.jsonb(OnArrivalWebhookLog.columnName('payload'));
      table.boolean(OnArrivalWebhookLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(OnArrivalWebhookLog.columnName('processedAt'));
      table.string(OnArrivalWebhookLog.columnName('processingStatus'), 50).index();
      table.boolean(OnArrivalWebhookLog.columnName('error')).defaultTo(false).index();
      table.dateTime(OnArrivalWebhookLog.columnName('errorAt'));
      table.text(OnArrivalWebhookLog.columnName('errorDetails'));
      table.integer(OnArrivalWebhookLog.columnName('retryCount')).defaultTo(0);

      table.dateTime(OnArrivalWebhookLog.columnName('createdAt')).index();
      table.dateTime(OnArrivalWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OnArrivalWebhookLog.table);
  }
}
