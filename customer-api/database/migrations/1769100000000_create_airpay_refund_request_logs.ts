import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentRefundRequestLog from 'App/Models/PaymentRefundRequestLog';

export default class CreateAirpayRefundRequestLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PaymentRefundRequestLog.table, (table) => {
      table.bigIncrements(PaymentRefundRequestLog.columnName('id')).primary();
      table.bigInteger(PaymentRefundRequestLog.columnName('customerId')).unsigned().notNullable().index();
      table.bigInteger(PaymentRefundRequestLog.columnName('bookingTransactionId')).unsigned().notNullable().index();
      table.bigInteger(PaymentRefundRequestLog.columnName('transactionId')).unsigned().notNullable().index();
      table.string(PaymentRefundRequestLog.columnName('refundReference'), 100).notNullable();
      table.decimal(PaymentRefundRequestLog.columnName('requestedAmount'), 10, 2).notNullable();
      table.string(PaymentRefundRequestLog.columnName('paymentGatewayRefundId'), 50).nullable().index();
      table.string(PaymentRefundRequestLog.columnName('status'), 50).notNullable().index();
      table.dateTime(PaymentRefundRequestLog.columnName('requestInitiatedAt')).notNullable();
      table.dateTime(PaymentRefundRequestLog.columnName('apiCalledAt')).nullable();
      table.dateTime(PaymentRefundRequestLog.columnName('webhookReceivedAt')).nullable();
      table.jsonb(PaymentRefundRequestLog.columnName('meta')).nullable();
      table.boolean(PaymentRefundRequestLog.columnName('error')).defaultTo(false);
      table.dateTime(PaymentRefundRequestLog.columnName('errorAt')).nullable();
      table.text(PaymentRefundRequestLog.columnName('errorDetails')).nullable();
      table.integer(PaymentRefundRequestLog.columnName('retryCount')).defaultTo(0);
      table.dateTime(PaymentRefundRequestLog.columnName('createdAt')).index();
      table.dateTime(PaymentRefundRequestLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PaymentRefundRequestLog.table);
  }
}
