import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentTransaction from 'App/Models/PaymentTransaction';

export default class UpdateAirpayTransactionsAddFlightBooking extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.bigInteger(PaymentTransaction.columnName('bookingTransactionId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.dropColumn(PaymentTransaction.columnName('bookingTransactionId'));
    });
  }
}
