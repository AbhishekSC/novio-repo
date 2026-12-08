import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSummaryHistory from 'App/Models/CustomerSummaryHistory';

export default class AlterCustomerSummaryHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSummaryHistory.table, (table) => {
      table.dropColumn('spense_webhook_log_id');
      table.bigInteger(CustomerSummaryHistory.columnName('customerSpenseTimelineId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSummaryHistory.table, (table) => {
      table.bigInteger('spense_webhook_log_id').index();
      table.dropColumn(CustomerSummaryHistory.columnName('customerSpenseTimelineId'));
    });
  }
}
