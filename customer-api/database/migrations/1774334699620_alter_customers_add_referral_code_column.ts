import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomerAddReferralAndIsUpiActiveColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('referralCode'), 30).nullable().index();
      table.string(Customer.columnName('referrerCode'), 20).nullable().index();
      table.boolean(Customer.columnName('isUpiActive')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('referralCode'));
      table.dropColumn(Customer.columnName('isUpiActive'));
      table.dropColumn(Customer.columnName('referrerCode'));
    });
  }
}
