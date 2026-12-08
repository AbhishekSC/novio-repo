import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDeviceHistory from 'App/Models/CustomerDeviceHistory';

export default class CreateCustomerDeviceHistory extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDeviceHistory.table, (table) => {
      table.bigInteger(CustomerDeviceHistory.columnName('id')).primary();
      table.bigInteger(CustomerDeviceHistory.columnName('customerId')).notNullable();
      table.string(CustomerDeviceHistory.columnName('deviceId'), 255).notNullable();
      table.string(CustomerDeviceHistory.columnName('platform')).notNullable();
      table.jsonb(CustomerDeviceHistory.columnName('deviceInfo'));

      table.dateTime(CustomerDeviceHistory.columnName('createdAt')).index();
      table.dateTime(CustomerDeviceHistory.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDeviceHistory.table);
  }
}
