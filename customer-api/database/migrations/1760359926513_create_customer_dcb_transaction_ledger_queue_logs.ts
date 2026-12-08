import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbTransactionLedgerQueueLog from 'App/Models/CustomerDcbTransactionLedgerQueueLog';

export default class CreateCustomerDcbTransactionLedgerQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDcbTransactionLedgerQueueLog.table, (table) => {
      table.bigInteger(CustomerDcbTransactionLedgerQueueLog.columnName('id')).primary();
      table.bigInteger(CustomerDcbTransactionLedgerQueueLog.columnName('customerId')).notNullable().index();
      table.string(CustomerDcbTransactionLedgerQueueLog.columnName('event')).notNullable().index();
      table.jsonb(CustomerDcbTransactionLedgerQueueLog.columnName('eventDetails')).notNullable();
      table.bigInteger(CustomerDcbTransactionLedgerQueueLog.columnName('dcbTimelineId')).index();
      table.boolean(CustomerDcbTransactionLedgerQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(CustomerDcbTransactionLedgerQueueLog.columnName('processedAt'));
      table.boolean(CustomerDcbTransactionLedgerQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(CustomerDcbTransactionLedgerQueueLog.columnName('errorAt'));
      table.jsonb(CustomerDcbTransactionLedgerQueueLog.columnName('errorDetails'));
      table.integer(CustomerDcbTransactionLedgerQueueLog.columnName('retryCount')).defaultTo(0).index();
      table.string(CustomerDcbTransactionLedgerQueueLog.columnName('remark'));
      table.date(CustomerDcbTransactionLedgerQueueLog.columnName('eventReceivedDate')).index();
      table.string(CustomerDcbTransactionLedgerQueueLog.columnName('status')).notNullable().index();

      table.datetime(CustomerDcbTransactionLedgerQueueLog.columnName('createdAt')).index();
      table.datetime(CustomerDcbTransactionLedgerQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDcbTransactionLedgerQueueLog.table);
  }
}
