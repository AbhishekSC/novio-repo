import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';

export default class CreateUnregisteredCustomers extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(UnregisteredCustomer.table, (table) => {
      table.bigInteger(UnregisteredCustomer.columnName('id')).primary();
      table.string(UnregisteredCustomer.columnName('code'), 20).notNullable();
      table.bigInteger(UnregisteredCustomer.columnName('mobile')).notNullable().index();

      table.dateTime(UnregisteredCustomer.columnName('createdAt')).index();
      table.dateTime(UnregisteredCustomer.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(UnregisteredCustomer.table);
  }
}
