import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSummaryHistory.table, (table) => {
      table.string(CustomerSummaryHistory.columnName('thresholdChangeStatus')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSummaryHistory.table, (table) => {
      table.dropColumn(CustomerSummaryHistory.columnName('thresholdChangeStatus'));
    });
  }
}
