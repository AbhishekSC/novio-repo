import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryQueueLog from 'App/Models/CustomerSbmSummaryQueueLog';

export default class AlterCustomerSbmSummaryQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.bigInteger(CustomerSbmSummaryQueueLog.columnName('customerSpenseTimelineId')).index();
      table.dateTime(CustomerSbmSummaryQueueLog.columnName('eventReceivedDate')).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummaryQueueLog.table, (table) => {
      table.dropColumn(CustomerSbmSummaryQueueLog.columnName('customerSpenseTimelineId'));
      table.date(CustomerSbmSummaryQueueLog.columnName('eventReceivedDate')).alter();
    });
  }
}
