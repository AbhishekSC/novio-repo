import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmTransactionLedgerQueueLog from 'App/Models/CustomerSbmTransactionLedgerQueueLog';

export default class CreateCustomerSbmTransactionLedgerQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSbmTransactionLedgerQueueLog.table, (table) => {
      table.bigInteger(CustomerSbmTransactionLedgerQueueLog.columnName('id')).primary();
      table.bigInteger(CustomerSbmTransactionLedgerQueueLog.columnName('customerId')).notNullable().index();
      table.string(CustomerSbmTransactionLedgerQueueLog.columnName('event')).notNullable().index();
      table.jsonb(CustomerSbmTransactionLedgerQueueLog.columnName('eventDetails')).notNullable();
      table.bigInteger(CustomerSbmTransactionLedgerQueueLog.columnName('customerSpenseTimelineId')).index();
      table.boolean(CustomerSbmTransactionLedgerQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(CustomerSbmTransactionLedgerQueueLog.columnName('processedAt'));
      table.boolean(CustomerSbmTransactionLedgerQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(CustomerSbmTransactionLedgerQueueLog.columnName('errorAt'));
      table.jsonb(CustomerSbmTransactionLedgerQueueLog.columnName('errorDetails'));
      table.integer(CustomerSbmTransactionLedgerQueueLog.columnName('retryCount')).defaultTo(0).index();
      table.string(CustomerSbmTransactionLedgerQueueLog.columnName('remark'));
      table.date(CustomerSbmTransactionLedgerQueueLog.columnName('eventReceivedDate')).index();

      table.datetime(CustomerSbmTransactionLedgerQueueLog.columnName('createdAt')).index();
      table.datetime(CustomerSbmTransactionLedgerQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSbmTransactionLedgerQueueLog.table);
  }
}
