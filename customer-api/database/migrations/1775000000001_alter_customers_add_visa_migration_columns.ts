import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomersAddVisaMigrationColumns extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.boolean(Customer.columnName('isVisaCustomer')).nullable().defaultTo(false);
      table.boolean(Customer.columnName('isVisaRupayMigrationDone')).nullable().defaultTo(false);
      table.boolean(Customer.columnName('hasOutstandingPayment')).nullable().defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('isVisaCustomer'));
      table.dropColumn(Customer.columnName('isVisaRupayMigrationDone'));
      table.dropColumn(Customer.columnName('hasOutstandingPayment'));
    });
  }
}
