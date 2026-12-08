import CustomerDeviceDetail from '#models/customer_device_detail';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateCustomerDeviceDetailsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(CustomerDeviceDetail.table, (table) => {
      table.string(CustomerDeviceDetail.columnName('id')).primary();
      table.string(CustomerDeviceDetail.columnName('novioCode')).index();
      table.string(CustomerDeviceDetail.columnName('platform'));
      table.string(CustomerDeviceDetail.columnName('token'));
      table.string(CustomerDeviceDetail.columnName('deviceId'));
      table.string(CustomerDeviceDetail.columnName('appVersion'));
      table.string(CustomerDeviceDetail.columnName('osVersion'));

      table.timestamp(CustomerDeviceDetail.columnName('createdAt'), { useTz: true }).index().defaultTo(this.now());
      table.timestamp(CustomerDeviceDetail.columnName('updatedAt'), { useTz: true }).defaultTo(this.now());
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(CustomerDeviceDetail.table);
  }
}
