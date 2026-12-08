import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';
import CustomerSbmTransactionLedgerQueueLog from 'App/Models/CustomerSbmTransactionLedgerQueueLog';

export default class AlterCustomerSbmSummaryTables extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmTransactionLedgerQueueLog.table, (table) => {
      table.string(CustomerSbmTransactionLedgerQueueLog.columnName('status'), 20).index().alter();
    });

    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.string(CustomerSbmSummaryQueueLog.columnName('status'), 20).index().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmTransactionLedgerQueueLog.table, (table) => {
      table.dropIndex([CustomerSbmTransactionLedgerQueueLog.columnName('status')]);
      table.string(CustomerSbmTransactionLedgerQueueLog.columnName('status'), 256).alter();
    });

    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.dropIndex([CustomerSbmSummaryQueueLog.columnName('status')]);
      table.string(CustomerSbmSummaryQueueLog.columnName('status'), 256).alter();
    });
  }
}
