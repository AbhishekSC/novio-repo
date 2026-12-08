import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Role from 'App/Models/Role';

export default class CreateRole extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Role.table, (table) => {
      table.string(Role.columnName('id'), 20).primary();

      table.jsonb(Role.columnName('creditCard')).notNullable();
      table.jsonb(Role.columnName('personalLoan')).notNullable();
      table.jsonb(Role.columnName('report')).notNullable();
      table.jsonb(Role.columnName('valuePacks')).notNullable();
      table.jsonb(Role.columnName('customer')).notNullable();

      table.dateTime(Role.columnName('createdAt'));
      table.dateTime(Role.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Role.table);
  }
}
