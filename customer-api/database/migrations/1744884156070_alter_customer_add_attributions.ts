import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomerAddAttribution extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('referrer'));
      table.string(Customer.columnName('utmSource'));
      table.string(Customer.columnName('utmCampaign'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('referrer'));
      table.dropColumn(Customer.columnName('utmSource'));
      table.dropColumn(Customer.columnName('utmCampaign'));
    });
  }
}
