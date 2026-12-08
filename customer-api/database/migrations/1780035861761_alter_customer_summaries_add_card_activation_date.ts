import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class AlterCustomerSummariesAddCardActivationDate extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDcbSummary.table, (table) => {
      table.timestamp(CustomerDcbSummary.columnName('cardActivationDate'));
    });
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.timestamp(CustomerSbmSummary.columnName('cardActivationDate'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDcbSummary.table, (table) => {
      table.dropColumn(CustomerDcbSummary.columnName('cardActivationDate'));
    });
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.dropColumn(CustomerSbmSummary.columnName('cardActivationDate'));
    });
  }
}
