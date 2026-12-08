import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';

export default class AlterCustomerDcbSummaries extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDcbSummary.table, (table) => {
      table.string(CustomerDcbSummary.columnName('cardLastFourDigits'), 4);
      table.boolean(CustomerDcbSummary.columnName('paymentOverdue')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDcbSummary.table, (table) => {
      table.dropColumn(CustomerDcbSummary.columnName('cardLastFourDigits'));
      table.dropColumn(CustomerDcbSummary.columnName('paymentOverdue'));
    });
  }
}
