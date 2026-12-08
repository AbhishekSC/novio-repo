import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDevice from 'App/Models/CustomerDevice';
import CustomerDeviceHistory from 'App/Models/CustomerDeviceHistory';

export default class AlterCustomerDevicesAddFirebaseInstallationId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.string(CustomerDevice.columnName('appInstanceId')).nullable();
    });

    this.schema.alterTable(CustomerDeviceHistory.table, (table) => {
      table.string(CustomerDeviceHistory.columnName('appInstanceId')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.dropColumn(CustomerDevice.columnName('appInstanceId'));
    });
    this.schema.alterTable(CustomerDeviceHistory.table, (table) => {
      table.dropColumn(CustomerDeviceHistory.columnName('appInstanceId'));
    });
  }
}
