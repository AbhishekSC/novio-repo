import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDevice from 'App/Models/CustomerDevice';

export default class AlterTblCustomerDevices extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.string(CustomerDevice.columnName('androidId'));
      table.string(CustomerDevice.columnName('androidSetId'));
      table.string(CustomerDevice.columnName('androidAdvId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.dropColumn(CustomerDevice.columnName('androidId'));
      table.dropColumn(CustomerDevice.columnName('androidSetId'));
      table.dropColumn(CustomerDevice.columnName('androidAdvId'));
    });
  }
}
