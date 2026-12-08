import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';
import CustomerSbmTransactionLedgerQueueLog from 'App/Models/CustomerSbmTransactionLedgerQueueLog';

export default class AlterCustomerSbmQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.string(CustomerSbmSummaryQueueLog.columnName('status'));
    });

    this.schema.alterTable(CustomerSbmTransactionLedgerQueueLog.table, (table) => {
      table.string(CustomerSbmTransactionLedgerQueueLog.columnName('status'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.dropColumn(CustomerSbmSummaryQueueLog.columnName('status'));
    });

    this.schema.alterTable(CustomerSbmTransactionLedgerQueueLog.table, (table) => {
      table.dropColumn(CustomerSbmTransactionLedgerQueueLog.columnName('status'));
    });
  }
}
