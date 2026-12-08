import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OnArrivalOutboundWebhookLog from 'App/Models/OnArrivalOutboundWebhookLog';

export default class CreateOnArrivalOutboundWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OnArrivalOutboundWebhookLog.table, (table) => {
      table.bigIncrements(OnArrivalOutboundWebhookLog.columnName('id')).primary();
      table.bigInteger(OnArrivalOutboundWebhookLog.columnName('customerId')).unsigned().notNullable().index();
      table.string(OnArrivalOutboundWebhookLog.columnName('webhookType'), 50).notNullable().index();
      table.string(OnArrivalOutboundWebhookLog.columnName('status'), 50).notNullable().index();
      table.bigInteger(OnArrivalOutboundWebhookLog.columnName('bookingTransactionId')).unsigned().notNullable().index();
      table.bigInteger(OnArrivalOutboundWebhookLog.columnName('refundSubTransactionId')).unsigned().nullable();
      table.jsonb(OnArrivalOutboundWebhookLog.columnName('request')).notNullable();
      table.jsonb(OnArrivalOutboundWebhookLog.columnName('response')).nullable();
      table.integer(OnArrivalOutboundWebhookLog.columnName('statusCode')).unsigned().nullable();
      table.decimal(OnArrivalOutboundWebhookLog.columnName('responseTime')).nullable();
      table.integer(OnArrivalOutboundWebhookLog.columnName('retryCount')).unsigned().defaultTo(0);
      table.text(OnArrivalOutboundWebhookLog.columnName('errorDetails')).nullable();
      table.dateTime(OnArrivalOutboundWebhookLog.columnName('lastAttemptAt')).nullable();
      table.dateTime(OnArrivalOutboundWebhookLog.columnName('completedAt')).nullable();

      table.dateTime(OnArrivalOutboundWebhookLog.columnName('createdAt')).index();
      table.dateTime(OnArrivalOutboundWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OnArrivalOutboundWebhookLog.table);
  }
}
