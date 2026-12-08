import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import FileLog from 'App/Models/FileLog';

export default class CreateFileLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(FileLog.table, (table) => {
      table.bigInteger(FileLog.columnName('id')).primary();
      table.string(FileLog.columnName('fileName'), 255).notNullable();
      table.string(FileLog.columnName('fileType'), 50).notNullable().index();
      table.string(FileLog.columnName('source'), 50).notNullable();
      table.string(FileLog.columnName('filePath'), 500);
      table.dateTime(FileLog.columnName('sftpDownloadedAt'));
      table.integer(FileLog.columnName('totalRecords')).defaultTo(0);
      table.integer(FileLog.columnName('processedRecords')).defaultTo(0);
      table.integer(FileLog.columnName('failedRecords')).defaultTo(0);
      table.string(FileLog.columnName('status'), 50).index();
      table.date(FileLog.columnName('reportingDate')).notNullable().index();
      table.bigInteger(FileLog.columnName('documentId')).unsigned().nullable().index();
      table.boolean(FileLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(FileLog.columnName('processedAt'));
      table.boolean(FileLog.columnName('error')).defaultTo(false).index();
      table.dateTime(FileLog.columnName('errorAt'));
      table.text(FileLog.columnName('errorDetails'));

      table.dateTime(FileLog.columnName('createdAt')).notNullable();
      table.dateTime(FileLog.columnName('updatedAt')).notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(FileLog.table);
  }
}
