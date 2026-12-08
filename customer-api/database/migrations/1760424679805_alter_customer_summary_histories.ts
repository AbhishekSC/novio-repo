import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';

export default class AlterCustomerSummaryHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSummaryHistory.table, (table) => {
      table.bigInteger(CustomerSummaryHistory.columnName('dcbTimelineId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSummaryHistory.table, (table) => {
      table.dropColumn(CustomerSummaryHistory.columnName('dcbTimelineId'));
    });
  }
}
