import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioAdminMaskLog from 'App/Models/NovioAdminMaskLog';

export default class AlterNovioAdminMaskLogs extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`ALTER TABLE tbl_novio_admin_logs RENAME TO ${NovioAdminMaskLog.table}`);
    this.schema.alterTable(NovioAdminMaskLog.table, (table) => {
      table.string(NovioAdminMaskLog.columnName('responsePath')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NovioAdminMaskLog.table, (table) => {
      table.dropColumn(NovioAdminMaskLog.columnName('responsePath'));
    });
  }
}
