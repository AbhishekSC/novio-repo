import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SftpLogs from 'App/Models/SftpLogs';

export default class CreateSftpLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SftpLogs.table, (table) => {
      table.bigInteger(SftpLogs.columnName('id')).primary();
      table.string('lender_id', 50).notNullable().index();
      table.string(SftpLogs.columnName('operation'), 50).notNullable().index();
      table.string(SftpLogs.columnName('localFilePath'), 500).nullable();
      table.string(SftpLogs.columnName('remoteFilePath'), 500).nullable();
      table.string(SftpLogs.columnName('status')).notNullable().index();
      table.text(SftpLogs.columnName('errorMessage')).nullable();
      table.bigInteger(SftpLogs.columnName('fileSize')).nullable();
      table.bigInteger(SftpLogs.columnName('duration')).nullable();
      table.jsonb(SftpLogs.columnName('meta')).nullable();
      table.dateTime(SftpLogs.columnName('createdAt')).index();
      table.dateTime(SftpLogs.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SftpLogs.table);
  }
}
