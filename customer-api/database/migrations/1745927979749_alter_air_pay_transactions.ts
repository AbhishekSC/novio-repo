import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentTransaction from 'App/Models/PaymentTransaction';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.string(PaymentTransaction.columnName('voucherId')).index();
      table.string(PaymentTransaction.columnName('productType')).index();
      table.string(PaymentTransaction.columnName('modeOfPayment')).index();
      table.string(PaymentTransaction.columnName('valuePackId')).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.dropColumn(PaymentTransaction.columnName('voucherId'));
      table.dropColumn(PaymentTransaction.columnName('productType'));
      table.dropColumn(PaymentTransaction.columnName('modeOfPayment'));
      table.string(PaymentTransaction.columnName('valuePackId')).notNullable().alter();
    });
  }
}
