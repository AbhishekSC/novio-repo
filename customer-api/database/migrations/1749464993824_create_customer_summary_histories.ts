import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';

export default class CreateCustomerSummaryHistories extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSummaryHistory.table, (table) => {
      table.bigInteger(CustomerSummaryHistory.columnName('id')).primary();
      table.bigInteger(CustomerSummaryHistory.columnName('customerId')).notNullable().index();
      table.string(CustomerSummaryHistory.columnName('event')).notNullable().index();
      table.string(CustomerSummaryHistory.columnName('key')).notNullable().index();
      table.string(CustomerSummaryHistory.columnName('oldValue'));
      table.string(CustomerSummaryHistory.columnName('newValue'));
      table.bigInteger('spense_webhook_log_id').index();
      table.string(CustomerSummaryHistory.columnName('source')).notNullable().index();

      table.dateTime(CustomerSummaryHistory.columnName('createdAt')).index();
      table.dateTime(CustomerSummaryHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSummaryHistory.table);
  }
}
