import { BaseSchema } from '@adonisjs/lucid/schema';

// Ported from customer-api's 1767331977347_create_on_arrival_webhook_logs_tables.ts
// — the booking-confirmation/cancellation webhook moves here with the booking
// orchestration it drives, closing the split-brain gap where OnArrival's
// webhook was still looking up bookings in customer-api's now-orphaned table.
export default class extends BaseSchema {
  protected tableName = 'tbl_on_arrival_webhook_logs';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').nullable().index();
      table.bigInteger('booking_transaction_id').nullable().index();
      table.string('on_arrival_order_id', 100).nullable().index();
      table.string('event_type', 50).nullable().index();
      table.jsonb('payload').nullable();
      table.boolean('processed').defaultTo(false).index();
      table.timestamp('processed_at', { useTz: true }).nullable();
      table.string('processing_status', 50).nullable().index();
      table.boolean('error').defaultTo(false).index();
      table.timestamp('error_at', { useTz: true }).nullable();
      table.text('error_details').nullable();
      table.integer('retry_count').defaultTo(0);
      table.timestamp('created_at', { useTz: true }).nullable().index();
      table.timestamp('updated_at', { useTz: true }).nullable().index();
    });
  }

  public async down() {
    this.schema.dropTable(this.tableName);
  }
}
