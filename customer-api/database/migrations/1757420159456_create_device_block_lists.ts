import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DeviceBlockList from 'App/Models/DeviceBlockList';

export default class CreateDeviceBlockList extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DeviceBlockList.table, (table) => {
      table.bigInteger(DeviceBlockList.columnName('id')).primary();
      table.string(DeviceBlockList.columnName('deviceId')).index().notNullable();
      table.jsonb(DeviceBlockList.columnName('deviceDetails'));

      table.dateTime(DeviceBlockList.columnName('createdAt')).index();
      table.dateTime(DeviceBlockList.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DeviceBlockList.table);
  }
}
