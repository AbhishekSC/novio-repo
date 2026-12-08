import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReportQueueLog from 'App/Models/BureauReportQueueLog';

export default class CreateBureauReportQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauReportQueueLog.table, (table) => {
      table.bigInteger(BureauReportQueueLog.columnName('id')).primary();
      table.bigInteger(BureauReportQueueLog.columnName('customerId')).index();
      table.jsonb(BureauReportQueueLog.columnName('report'));
      table.boolean(BureauReportQueueLog.columnName('processed')).defaultTo(false);
      table.dateTime(BureauReportQueueLog.columnName('processedAt'));
      table.boolean(BureauReportQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(BureauReportQueueLog.columnName('errorAt'));
      table.string(BureauReportQueueLog.columnName('errorDetails'));
      table.integer(BureauReportQueueLog.columnName('retryCount')).defaultTo(0);
      table.string(BureauReportQueueLog.columnName('remark'));
      table.dateTime(BureauReportQueueLog.columnName('createdAt')).index();
      table.dateTime(BureauReportQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauReportQueueLog.table);
  }
}
