import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AdminReportDownloadLog from 'App/Models/AdminReportDownloadLog';

export default class CreateAdminReportDownloadLogTable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AdminReportDownloadLog.table, (table) => {
      table.bigInteger(AdminReportDownloadLog.columnName('id')).primary();
      table.bigInteger(AdminReportDownloadLog.columnName('adminId')).notNullable().index();
      table.dateTime(AdminReportDownloadLog.columnName('from')).index();
      table.dateTime(AdminReportDownloadLog.columnName('to')).index();
      table.string(AdminReportDownloadLog.columnName('fileUrl'));
      table.string(AdminReportDownloadLog.columnName('status')).index();
      table.boolean(AdminReportDownloadLog.columnName('success'));
      table.boolean(AdminReportDownloadLog.columnName('error'));
      table.string(AdminReportDownloadLog.columnName('type')).index();
      table.jsonb(AdminReportDownloadLog.columnName('params'));
      table.dateTime(AdminReportDownloadLog.columnName('createdAt')).index();
      table.dateTime(AdminReportDownloadLog.columnName('updatedAt')).index();
      table.jsonb(AdminReportDownloadLog.columnName('errorDetails'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AdminReportDownloadLog.table);
  }
}
