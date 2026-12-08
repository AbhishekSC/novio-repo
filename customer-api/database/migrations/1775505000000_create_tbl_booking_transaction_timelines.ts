import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransactionTimeline from 'App/Models/BookingTransactionTimeline';

export default class CreateBookingTransactionTimelines extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BookingTransactionTimeline.table, (table) => {
      table.bigInteger(BookingTransactionTimeline.columnName('id')).primary();
      table.bigInteger(BookingTransactionTimeline.columnName('bookingTransactionId')).notNullable().index();
      table.bigInteger(BookingTransactionTimeline.columnName('customerId')).notNullable().index();
      table.string(BookingTransactionTimeline.columnName('eventType'), 50).notNullable().index();
      table.string(BookingTransactionTimeline.columnName('status'), 50).notNullable();
      table.string(BookingTransactionTimeline.columnName('bookingStatus'), 50).notNullable();
      table.jsonb(BookingTransactionTimeline.columnName('meta')).nullable();
      table.dateTime(BookingTransactionTimeline.columnName('createdAt')).notNullable().index();
      table.dateTime(BookingTransactionTimeline.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BookingTransactionTimeline.table);
  }
}
