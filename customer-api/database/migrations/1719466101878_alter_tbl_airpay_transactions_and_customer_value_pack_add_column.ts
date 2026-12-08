import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import CustomerValuePack from 'App/Models/CustomerValuePack';

export default class AlterAirpayTransactionAndCustomerValuePackAddColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.boolean(PaymentTransaction.columnName('isRefunded')).defaultTo(false);
      table.boolean(PaymentTransaction.columnName('wasSuccess')).defaultTo(false);
    });
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.boolean(CustomerValuePack.columnName('isRefunded')).defaultTo(false);
      table.boolean(CustomerValuePack.columnName('wasSuccess')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.dropColumn(PaymentTransaction.columnName('isRefunded'));
      table.dropColumn(PaymentTransaction.columnName('wasSuccess'));
    });
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.dropColumn(CustomerValuePack.columnName('isRefunded'));
      table.dropColumn(CustomerValuePack.columnName('wasSuccess'));
    });
  }
}
