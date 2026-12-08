import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';

export default class AlterCustomerSbmTransactionLedger extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmTransactionLedger.table, (table) => {
      table.boolean(CustomerSbmTransactionLedger.columnName('isManualEntry')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmTransactionLedger.table, (table) => {
      table.dropColumn(CustomerSbmTransactionLedger.columnName('isManualEntry'));
    });
  }
}
