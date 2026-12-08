import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerOnboardingSummaryQueueLog from 'App/Models/DcbCustomerOnboardingSummaryQueueLog';

export default class CreateDcbCustomerOnboardingSummaryQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbCustomerOnboardingSummaryQueueLog.table, (table) => {
      table.bigInteger(DcbCustomerOnboardingSummaryQueueLog.columnName('id')).primary();
      table.bigInteger(DcbCustomerOnboardingSummaryQueueLog.columnName('customerId')).index().notNullable();
      table.boolean(DcbCustomerOnboardingSummaryQueueLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(DcbCustomerOnboardingSummaryQueueLog.columnName('processedAt')).index();
      table.boolean(DcbCustomerOnboardingSummaryQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(DcbCustomerOnboardingSummaryQueueLog.columnName('errorAt')).index();
      table.text(DcbCustomerOnboardingSummaryQueueLog.columnName('errorDetails'));
      table.integer(DcbCustomerOnboardingSummaryQueueLog.columnName('retryCount')).defaultTo(0);
      table.text(DcbCustomerOnboardingSummaryQueueLog.columnName('remark'));
      table.dateTime(DcbCustomerOnboardingSummaryQueueLog.columnName('createdAt')).index();
      table.dateTime(DcbCustomerOnboardingSummaryQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbCustomerOnboardingSummaryQueueLog.table);
  }
}
