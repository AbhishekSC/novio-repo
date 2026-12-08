import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDeviceHistory from 'App/Models/CustomerDeviceHistory';

export default class AlterTblCustomerDevicesHistories extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDeviceHistory.table, (table) => {
      table.string(CustomerDeviceHistory.columnName('androidId'));
      table.string(CustomerDeviceHistory.columnName('androidSetId'));
      table.string(CustomerDeviceHistory.columnName('androidAdvId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDeviceHistory.table, (table) => {
      table.dropColumn(CustomerDeviceHistory.columnName('androidId'));
      table.dropColumn(CustomerDeviceHistory.columnName('androidSetId'));
      table.dropColumn(CustomerDeviceHistory.columnName('androidAdvId'));
    });
  }
}
