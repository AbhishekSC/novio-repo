import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomerMakeFullNameAndLastNameNullable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('fullName'), 150).nullable().alter();
      table.string(Customer.columnName('lastName'), 150).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('fullName'), 150).notNullable().alter();
      table.string(Customer.columnName('lastName'), 150).notNullable().alter();
    });
  }
}
