import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransaction from 'App/Models/BookingTransaction';

export default class AlterBookingTransactionsAddPaymentCancellationType extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.string(BookingTransaction.columnName('paymentCancellationType'), 50).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.dropColumn(BookingTransaction.columnName('paymentCancellationType'));
    });
  }
}
