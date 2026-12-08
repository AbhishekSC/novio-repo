import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransaction from 'App/Models/BookingTransaction';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.string(BookingTransaction.columnName('onArrivalTransactionId'), 100).nullable().index();
      table.string(BookingTransaction.columnName('utr'), 100).index();
      table.string(BookingTransaction.columnName('rrn'), 100).index();
      table.date(BookingTransaction.columnName('dateOfTravel'));
      table.decimal(BookingTransaction.columnName('baseFare'), 10, 2).defaultTo(0);
      table.decimal(BookingTransaction.columnName('taxAmount'), 10, 2).defaultTo(0);
      table.decimal(BookingTransaction.columnName('amountRefunded'), 10, 2).defaultTo(0);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.dropColumn(BookingTransaction.columnName('onArrivalTransactionId'));
      table.dropColumn(BookingTransaction.columnName('utr'));
      table.dropColumn(BookingTransaction.columnName('rrn'));
      table.dropColumn(BookingTransaction.columnName('dateOfTravel'));
      table.dropColumn(BookingTransaction.columnName('baseFare'));
      table.dropColumn(BookingTransaction.columnName('taxAmount'));
      table.dropColumn(BookingTransaction.columnName('amountRefunded'));
    });
  }
}
