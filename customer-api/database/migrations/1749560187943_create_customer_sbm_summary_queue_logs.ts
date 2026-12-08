import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';

export default class CreateCustomerSbmSummaryQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.bigInteger(CustomerSbmSummaryQueueLog.columnName('id')).primary();
      table.bigInteger(CustomerSbmSummaryQueueLog.columnName('customerId')).notNullable().index();
      table.string(CustomerSbmSummaryQueueLog.columnName('event')).notNullable().index();
      table.jsonb(CustomerSbmSummaryQueueLog.columnName('eventDetails')).notNullable();
      table.bigInteger('spense_webhook_log_id').index();
      table.boolean(CustomerSbmSummaryQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(CustomerSbmSummaryQueueLog.columnName('processedAt'));
      table.boolean(CustomerSbmSummaryQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(CustomerSbmSummaryQueueLog.columnName('errorAt'));
      table.jsonb(CustomerSbmSummaryQueueLog.columnName('errorDetails'));
      table.integer(CustomerSbmSummaryQueueLog.columnName('retryCount')).defaultTo(0);
      table.string(CustomerSbmSummaryQueueLog.columnName('remark'));
      table.date(CustomerSbmSummaryQueueLog.columnName('eventReceivedDate')).index();
      table.boolean('is_back_dated_event').defaultTo(false).index();

      table.datetime(CustomerSbmSummaryQueueLog.columnName('createdAt')).index();
      table.datetime(CustomerSbmSummaryQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSbmSummaryQueueLog.table);
  }
}
