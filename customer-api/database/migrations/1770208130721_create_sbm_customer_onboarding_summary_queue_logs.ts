import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerOnboardingSummaryQueueLog from 'App/Models/SbmCustomerOnboardingSummaryQueueLog';

export default class CreateSbmCustomerOnboardingSummaryQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerOnboardingSummaryQueueLog.table, (table) => {
      table.bigInteger(SbmCustomerOnboardingSummaryQueueLog.columnName('id')).primary();
      table.bigInteger(SbmCustomerOnboardingSummaryQueueLog.columnName('customerId')).index().notNullable();
      table.boolean(SbmCustomerOnboardingSummaryQueueLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(SbmCustomerOnboardingSummaryQueueLog.columnName('processedAt')).index();
      table.boolean(SbmCustomerOnboardingSummaryQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(SbmCustomerOnboardingSummaryQueueLog.columnName('errorAt')).index();
      table.text(SbmCustomerOnboardingSummaryQueueLog.columnName('errorDetails'));
      table.integer(SbmCustomerOnboardingSummaryQueueLog.columnName('retryCount')).defaultTo(0);
      table.text(SbmCustomerOnboardingSummaryQueueLog.columnName('remark'));
      table.dateTime(SbmCustomerOnboardingSummaryQueueLog.columnName('createdAt')).index();
      table.dateTime(SbmCustomerOnboardingSummaryQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerOnboardingSummaryQueueLog.table);
  }
}
