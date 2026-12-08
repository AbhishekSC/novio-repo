import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Admin from 'App/Models/Admin';
import AdminApiToken from 'App/Models/AdminApiToken';

export default class CreateAdminApiToken extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AdminApiToken.table, (table) => {
      table.increments(AdminApiToken.columnName('id')).primary();
      table.bigInteger(AdminApiToken.columnName('adminId')).references('id').inTable(Admin.table).onDelete('CASCADE');
      table.string(AdminApiToken.columnName('type'), 20).notNullable();
      table.string(AdminApiToken.columnName('token'), 64).notNullable();
      table.string(AdminApiToken.columnName('name'), 50).notNullable();

      table.timestamp(AdminApiToken.columnName('expiresAt'), { useTz: true }).nullable();
      table.timestamp(AdminApiToken.columnName('createdAt'), { useTz: true }).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AdminApiToken.table);
  }
}
