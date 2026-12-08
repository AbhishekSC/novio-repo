import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDevice from 'App/Models/CustomerDevice';

export default class AlterCustomerDeviceIndexCustomer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.index(CustomerDevice.columnName('customerId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerDevice.table, (table) => {
      table.dropIndex(CustomerDevice.columnName('customerId'));
    });
  }
}
