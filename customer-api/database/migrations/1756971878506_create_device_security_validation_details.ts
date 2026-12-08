import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DeviceSecurityValidationDetail from 'App/Models/DeviceSecurityValidationDetail';

export default class CreateDeviceSecurityValidationDetails extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DeviceSecurityValidationDetail.table, (table) => {
      table.bigInteger(DeviceSecurityValidationDetail.columnName('id')).primary();
      table.string(DeviceSecurityValidationDetail.columnName('deviceId')).index().notNullable();
      table.jsonb(DeviceSecurityValidationDetail.columnName('deviceDetails'));
      table.string(DeviceSecurityValidationDetail.columnName('ipAddress')).index();
      table.jsonb(DeviceSecurityValidationDetail.columnName('headers'));
      table.string(DeviceSecurityValidationDetail.columnName('platform')).index();
      table.jsonb(DeviceSecurityValidationDetail.columnName('securityParameters'));
      table.text(DeviceSecurityValidationDetail.columnName('integrityToken')).index();
      table.jsonb(DeviceSecurityValidationDetail.columnName('deviceIntegrityCheckResponse'));
      table.boolean(DeviceSecurityValidationDetail.columnName('isBlocked')).index().defaultTo(false);
      table.boolean(DeviceSecurityValidationDetail.columnName('isWarned')).index().defaultTo(false);
      table.jsonb(DeviceSecurityValidationDetail.columnName('response'));
      table.dateTime(DeviceSecurityValidationDetail.columnName('createdAt')).index();
      table.dateTime(DeviceSecurityValidationDetail.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DeviceSecurityValidationDetail.table);
  }
}
