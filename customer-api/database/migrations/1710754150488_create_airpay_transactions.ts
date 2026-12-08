import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentTransaction from 'App/Models/PaymentTransaction';

export default class CreateAirpayTransaction extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PaymentTransaction.table, (table) => {
      table.string(PaymentTransaction.columnName('id'), 50).primary();
      table.bigInteger(PaymentTransaction.columnName('customerId')).notNullable().index();
      table.string(PaymentTransaction.columnName('valuePackId')).notNullable().index();
      table.string(PaymentTransaction.columnName('orderId')).notNullable().index();
      table.string(PaymentTransaction.columnName('transactionStatus')).notNullable();
      table.float(PaymentTransaction.columnName('amount'));
      table.jsonb(PaymentTransaction.columnName('meta'));

      table.dateTime(PaymentTransaction.columnName('createdAt')).index();
      table.dateTime(PaymentTransaction.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PaymentTransaction.table);
  }
}
