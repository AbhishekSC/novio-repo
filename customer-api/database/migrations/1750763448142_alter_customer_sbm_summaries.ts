import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class AlterCustomerSbmSummary extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.float(CustomerSbmSummary.columnName('threshold')).index();
      table.float(CustomerSbmSummary.columnName('totalUtilized')).index();
      table.float(CustomerSbmSummary.columnName('totalUtilization')).index();
      table.float(CustomerSbmSummary.columnName('availableLimit')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.dropColumn(CustomerSbmSummary.columnName('threshold'));
      table.dropColumn(CustomerSbmSummary.columnName('totalUtilized'));
      table.dropColumn(CustomerSbmSummary.columnName('totalUtilization'));
      table.dropColumn(CustomerSbmSummary.columnName('availableLimit'));
    });
  }
}
