import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DeviceIntegrityCheck from 'App/Models/DeviceIntegrityCheck';

export default class CreateDeviceIntegrityCheck extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DeviceIntegrityCheck.table, (table) => {
      table.bigInteger(DeviceIntegrityCheck.columnName('id')).primary();
      table.string(DeviceIntegrityCheck.columnName('deviceId')).index();
      table.jsonb(DeviceIntegrityCheck.columnName('deviceDetails'));
      table.text(DeviceIntegrityCheck.columnName('integrityToken')).index();
      table.jsonb(DeviceIntegrityCheck.columnName('integrityCheckResponse'));
      table.dateTime(DeviceIntegrityCheck.columnName('integrityCheckDateTime')).index();
      table.dateTime(DeviceIntegrityCheck.columnName('createdAt')).index();
      table.dateTime(DeviceIntegrityCheck.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DeviceIntegrityCheck.table);
  }
}
