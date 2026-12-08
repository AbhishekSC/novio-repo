import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioAdminMaskLog from 'App/Models/NovioAdminMaskLog';

export default class CreateNovioAdminMaskLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NovioAdminMaskLog.table, (table) => {
      table.bigInteger(NovioAdminMaskLog.columnName('id')).primary();
      table.bigInteger(NovioAdminMaskLog.columnName('adminId')).notNullable().index();
      table.bigInteger(NovioAdminMaskLog.columnName('customerId')).index();
      table.string(NovioAdminMaskLog.columnName('screen')).index();
      table.string(NovioAdminMaskLog.columnName('fieldName')).notNullable().index();
      table.jsonb(NovioAdminMaskLog.columnName('meta'));
      table.boolean(NovioAdminMaskLog.columnName('hasAccess')).defaultTo(false);

      table.dateTime(NovioAdminMaskLog.columnName('createdAt')).index();
      table.dateTime(NovioAdminMaskLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NovioAdminMaskLog.table);
  }
}
