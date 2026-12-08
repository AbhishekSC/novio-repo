import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class CreateCustomer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dateTime(Customer.columnName('suspendedDate')).nullable();
      table.dateTime(Customer.columnName('panVerifiedDate')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumns(Customer.columnName('suspendedDate'), Customer.columnName('panVerifiedDate'));
    });
  }
}
