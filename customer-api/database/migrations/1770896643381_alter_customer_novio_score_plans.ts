import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';

export default class AlterCustomerNovioScorePlans extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerNovioScorePlan.table, (table) => {
      // Rename airPayTransactionId to airpayTransactionId (air_pay_transaction_id to airpay_transaction_id)
      table.renameColumn('air_pay_transaction_id', CustomerNovioScorePlan.columnName('transactionId'));

      // Add new columns
      table.bigInteger(CustomerNovioScorePlan.columnName('invoiceNumber')).nullable();
      table.bigInteger(CustomerNovioScorePlan.columnName('documentId')).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerNovioScorePlan.table, (table) => {
      // Revert column rename
      table.renameColumn(CustomerNovioScorePlan.columnName('transactionId'), 'air_pay_transaction_id');

      // Drop new columns
      table.dropColumn(CustomerNovioScorePlan.columnName('invoiceNumber'));
      table.dropColumn(CustomerNovioScorePlan.columnName('documentId'));
    });
  }
}
