import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReportUpdateQueueLog from 'App/Models/BureauReportUpdateQueueLog';

export default class CreateBureauReportUpdateQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauReportUpdateQueueLog.table, (table) => {
      table.bigInteger(BureauReportUpdateQueueLog.columnName('id')).primary();
      table.bigInteger(BureauReportUpdateQueueLog.columnName('customerId')).index();
      table.jsonb(BureauReportUpdateQueueLog.columnName('report'));
      table.boolean(BureauReportUpdateQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(BureauReportUpdateQueueLog.columnName('processedAt'));
      table.boolean(BureauReportUpdateQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(BureauReportUpdateQueueLog.columnName('errorAt'));
      table.text(BureauReportUpdateQueueLog.columnName('errorDetails'));

      table.date(BureauReportUpdateQueueLog.columnName('createdAt')).index();
      table.date(BureauReportUpdateQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauReportUpdateQueueLog.table);
  }
}
