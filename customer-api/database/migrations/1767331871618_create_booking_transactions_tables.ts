import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransaction from 'App/Models/BookingTransaction';

export default class CreateBookingTransaction extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BookingTransaction.table, (table) => {
      table.bigIncrements(BookingTransaction.columnName('id')).primary();
      table.bigInteger(BookingTransaction.columnName('customerId')).notNullable().index();
      table.bigInteger(BookingTransaction.columnName('transactionId')).index();
      table.bigInteger(BookingTransaction.columnName('rewardsTransactionId')).index();
      table.string(BookingTransaction.columnName('onArrivalOrderId'), 100).index();
      table.string(BookingTransaction.columnName('bookingReference'), 100);
      table.decimal(BookingTransaction.columnName('baseAmount'), 10, 2).notNullable();
      table.decimal(BookingTransaction.columnName('convenienceFee'), 10, 2).defaultTo(0);
      table.decimal(BookingTransaction.columnName('discountAmount'), 10, 2).defaultTo(0);
      table.integer(BookingTransaction.columnName('coinsRedeemed')).defaultTo(0);
      table.integer(BookingTransaction.columnName('coinsRefunded')).defaultTo(0);
      table.decimal(BookingTransaction.columnName('coinsRedeemedValue'), 10, 2).defaultTo(0);
      table.decimal(BookingTransaction.columnName('finalAmount'), 10, 2).notNullable();
      table.decimal(BookingTransaction.columnName('effectiveAmount'), 10, 2).notNullable().defaultTo(0);
      table.string(BookingTransaction.columnName('coinsEarnedStatus'), 50).index();
      table.integer(BookingTransaction.columnName('coinsEarned')).defaultTo(0);
      table.date(BookingTransaction.columnName('fulfillmentDate')).index();
      table.dateTime(BookingTransaction.columnName('coinsCreditedAt')).index();
      table.string(BookingTransaction.columnName('transactionStatus'), 50).notNullable().index();
      table.string(BookingTransaction.columnName('bookingStatus'), 50).index();
      table.jsonb(BookingTransaction.columnName('flightDetails'));
      table.jsonb(BookingTransaction.columnName('meta'));

      table.dateTime(BookingTransaction.columnName('createdAt')).index();
      table.dateTime(BookingTransaction.columnName('updatedAt')).index();
      table.dateTime(BookingTransaction.columnName('deletedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BookingTransaction.table);
  }
}
