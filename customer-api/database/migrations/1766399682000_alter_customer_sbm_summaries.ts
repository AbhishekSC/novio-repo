import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class AlterCustomerSbmSummaries extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.string(CustomerSbmSummary.columnName('cardLastFourDigits'), 4);
      table.boolean(CustomerSbmSummary.columnName('paymentOverdue')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.dropColumn(CustomerSbmSummary.columnName('cardLastFourDigits'));
      table.dropColumn(CustomerSbmSummary.columnName('paymentOverdue'));
    });
  }
}
