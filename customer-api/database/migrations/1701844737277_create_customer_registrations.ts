import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerRegistration from 'App/Models/CustomerRegistration';

export default class CreateCustomerRegistration extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerRegistration.table, (table) => {
      table.bigInteger(CustomerRegistration.columnName('id')).primary();
      table.bigInteger(CustomerRegistration.columnName('mobile')).notNullable();
      table.string(CustomerRegistration.columnName('hash')).notNullable().index();
      table.string(CustomerRegistration.columnName('fullName'), 255);
      table.string(CustomerRegistration.columnName('lastName'), 255);
      table.bigInteger(CustomerRegistration.columnName('customerId')).index();
      table.string(CustomerRegistration.columnName('pan'), 10);
      table.jsonb(CustomerRegistration.columnName('meta'));
      table.string(CustomerRegistration.columnName('token'));
      table.string(CustomerRegistration.columnName('status')).notNullable();
      table.string(CustomerRegistration.columnName('deviceId'));
      table.jsonb(CustomerRegistration.columnName('deviceDetail'));
      table.dateTime(CustomerRegistration.columnName('createdAt')).index();
      table.dateTime(CustomerRegistration.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerRegistration.table);
  }
}
