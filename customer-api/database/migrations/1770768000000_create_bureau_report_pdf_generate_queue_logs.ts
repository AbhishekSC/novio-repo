import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReportPdfGenerateQueueLog from 'App/Models/BureauReportPdfGenerateQueueLog';

export default class CreateBureauReportPdfGenerateQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauReportPdfGenerateQueueLog.table, (table) => {
      table.bigInteger(BureauReportPdfGenerateQueueLog.columnName('id')).primary();
      table.bigInteger(BureauReportPdfGenerateQueueLog.columnName('customerId')).notNullable().index();
      table.jsonb(BureauReportPdfGenerateQueueLog.columnName('payload')).nullable();
      table.boolean(BureauReportPdfGenerateQueueLog.columnName('processed')).defaultTo(false).index();
      table.timestamp(BureauReportPdfGenerateQueueLog.columnName('processedAt'));
      table.boolean(BureauReportPdfGenerateQueueLog.columnName('error')).defaultTo(false).index();
      table.timestamp(BureauReportPdfGenerateQueueLog.columnName('errorAt'));
      table.text(BureauReportPdfGenerateQueueLog.columnName('errorDetails'));
      table.integer(BureauReportPdfGenerateQueueLog.columnName('retryCount')).defaultTo(0).index();

      table.timestamp(BureauReportPdfGenerateQueueLog.columnName('createdAt')).index();
      table.timestamp(BureauReportPdfGenerateQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauReportPdfGenerateQueueLog.table);
  }
}
