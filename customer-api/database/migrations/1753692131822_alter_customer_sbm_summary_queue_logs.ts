import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';

export default class AlterSustomerSbmSummaryQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.dropColumn('spense_webhook_log_id');
      table.dropColumn('is_back_dated_event');
      table.string(CustomerSbmSummaryQueueLog.columnName('event')).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.bigInteger('spense_webhook_log_id').index();
      table.boolean('is_back_dated_event').defaultTo(false).index();
      table.string(CustomerSbmSummaryQueueLog.columnName('event')).notNullable().alter();
    });
  }
}
