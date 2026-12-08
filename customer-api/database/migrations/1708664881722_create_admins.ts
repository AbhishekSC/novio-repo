import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Admin from 'App/Models/Admin';

export default class CreateAdmin extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Admin.table, (table) => {
      table.bigInteger(Admin.columnName('id')).primary();
      table.bigInteger(Admin.columnName('mobile')).unique().index();
      table.string(Admin.columnName('roleId'));

      table.string(Admin.columnName('fullName'), 255);
      table.string(Admin.columnName('gender'), 6);
      table.string(Admin.columnName('email'), 255);
      table.jsonb(Admin.columnName('accessModifiers'));

      table.dateTime(Admin.columnName('createdAt')).index();
      table.dateTime(Admin.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Admin.table);
  }
}
