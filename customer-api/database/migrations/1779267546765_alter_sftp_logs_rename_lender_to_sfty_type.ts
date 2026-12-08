import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SftpLogs from 'App/Models/SftpLogs';

export default class AlterSftpLogsRenameLenderToSource extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SftpLogs.table, (table) => {
      table.renameColumn('lender_id', SftpLogs.columnName('source'));
    });
  }
}
