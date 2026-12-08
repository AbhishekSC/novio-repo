import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDevice from 'App/Models/CustomerDevice';
import CustomerDeviceHistory from 'App/Models/CustomerDeviceHistory';

export default class AlterCustomerDeviceAddAppsFlyerId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.string(CustomerDevice.columnName('appsFlyerId'));
    });

    this.schema.alterTable(CustomerDeviceHistory.table, (table) => {
      table.string(CustomerDeviceHistory.columnName('appsFlyerId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.dropColumn(CustomerDevice.columnName('appsFlyerId'));
    });

    this.schema.alterTable(CustomerDeviceHistory.table, (table) => {
      table.dropColumn(CustomerDeviceHistory.columnName('appsFlyerId'));
    });
  }
}
