import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentStatusQueueLog from 'App/Models/PaymentStatusQueueLog';

export default class CreateAirPayStatusQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PaymentStatusQueueLog.table, (table) => {
      table.string(PaymentStatusQueueLog.columnName('id'), 50).primary();
      table.bigInteger(PaymentStatusQueueLog.columnName('transactionId')).notNullable().index();
      table.string(PaymentStatusQueueLog.columnName('status')).index();
      table.boolean(PaymentStatusQueueLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(PaymentStatusQueueLog.columnName('processedAt'));
      table.boolean(PaymentStatusQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(PaymentStatusQueueLog.columnName('errorAt'));
      table.string(PaymentStatusQueueLog.columnName('errorDetails'));
      table.integer(PaymentStatusQueueLog.columnName('retryCount')).index();

      table.dateTime(PaymentStatusQueueLog.columnName('createdAt')).index();
      table.dateTime(PaymentStatusQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PaymentStatusQueueLog.table);
  }
}
