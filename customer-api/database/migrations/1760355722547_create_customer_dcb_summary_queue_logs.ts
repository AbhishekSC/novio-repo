import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummaryQueueLog from 'App/Models/CustomerDcbSummaryQueueLog';

export default class CreateCustomerDcbSummaryQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDcbSummaryQueueLog.table, (table) => {
      table.bigInteger(CustomerDcbSummaryQueueLog.columnName('id')).primary();
      table.bigInteger(CustomerDcbSummaryQueueLog.columnName('customerId')).notNullable().index();
      table.string(CustomerDcbSummaryQueueLog.columnName('event')).index();
      table.jsonb(CustomerDcbSummaryQueueLog.columnName('eventDetails')).notNullable();
      table.boolean(CustomerDcbSummaryQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(CustomerDcbSummaryQueueLog.columnName('processedAt'));
      table.boolean(CustomerDcbSummaryQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(CustomerDcbSummaryQueueLog.columnName('errorAt'));
      table.jsonb(CustomerDcbSummaryQueueLog.columnName('errorDetails'));
      table.integer(CustomerDcbSummaryQueueLog.columnName('retryCount')).defaultTo(0);
      table.string(CustomerDcbSummaryQueueLog.columnName('remark'));
      table.dateTime(CustomerDcbSummaryQueueLog.columnName('eventReceivedDate')).index();
      table.bigInteger(CustomerDcbSummaryQueueLog.columnName('dcbTimelineId')).index();
      table.string(CustomerDcbSummaryQueueLog.columnName('status'));

      table.datetime(CustomerDcbSummaryQueueLog.columnName('createdAt')).index();
      table.datetime(CustomerDcbSummaryQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDcbSummaryQueueLog.table);
  }
}
