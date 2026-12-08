import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDevice from 'App/Models/CustomerDevice';

export default class CreateCustomerDevice extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDevice.table, (table) => {
      table.bigInteger(CustomerDevice.columnName('id')).primary();
      table.bigInteger(CustomerDevice.columnName('customerId')).notNullable();
      table.string(CustomerDevice.columnName('deviceId'), 255).notNullable();
      table.string(CustomerDevice.columnName('platform')).notNullable();
      table.string(CustomerDevice.columnName('token'), 255);
      table.jsonb(CustomerDevice.columnName('deviceInfo'));

      table.dateTime(CustomerDevice.columnName('createdAt')).index();
      table.dateTime(CustomerDevice.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDevice.table);
  }
}
