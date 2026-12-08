import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerUpiAccount from 'App/Models/CustomerUpiAccount';

export default class CreateCustomerUpiAccountTables extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerUpiAccount.table, (table) => {
      table.string(CustomerUpiAccount.columnName('id')).primary();
      table.bigInteger(CustomerUpiAccount.columnName('customerId')).index();
      table.string(CustomerUpiAccount.columnName('vpa'), 50).notNullable().unique().index();
      table.string(CustomerUpiAccount.columnName('accountType'), 50).nullable();
      table.string(CustomerUpiAccount.columnName('type'), 20).notNullable();
      table.boolean(CustomerUpiAccount.columnName('isPrimary')).notNullable().defaultTo(false).index();
      table.boolean(CustomerUpiAccount.columnName('isNovioCard')).notNullable().defaultTo(false).index();
      table.timestamp(CustomerUpiAccount.columnName('createdAt')).index();
      table.timestamp(CustomerUpiAccount.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerUpiAccount.table);
  }
}
