import { BaseSchema } from '@adonisjs/lucid/schema';

// Ported from customer-api's 1739855400000_create_on_arrival_notification_logs_tables.ts
export default class extends BaseSchema {
  protected tableName = 'tbl_on_arrival_notification_logs';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').nullable().index();
      table.bigInteger('booking_transaction_id').nullable().index();
      table.string('notification_type', 100).nullable().index();
      table.string('notification_id', 100).nullable();
      table.jsonb('payload').nullable();
      table.boolean('processed').defaultTo(false).index();
      table.timestamp('processed_at', { useTz: true }).nullable();
      table.string('processing_status', 100).nullable().index();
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
