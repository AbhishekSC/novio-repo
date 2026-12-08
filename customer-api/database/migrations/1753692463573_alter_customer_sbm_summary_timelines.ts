import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryTimeline from 'App/Models/CustomerSbmSummaryTimeline';

export default class AlterCustomerSbmSummaryTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryTimeline.table, (table) => {
      table.dropColumn('spense_webhook_log_id');
      table.bigInteger(CustomerSbmSummaryTimeline.columnName('customerSpenseTimelineId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryTimeline.table, (table) => {
      table.bigInteger('spense_webhook_log_id').index();
      table.dropColumn(CustomerSbmSummaryTimeline.columnName('customerSpenseTimelineId'));
    });
  }
}
