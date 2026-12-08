import { BaseSchema } from '@adonisjs/lucid/schema';

// Ported from customer-api's create_on_arrival_outbound_webhook_logs_tables.ts
export default class extends BaseSchema {
  protected tableName = 'tbl_on_arrival_outbound_webhook_logs';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table.string('webhook_type', 50).notNullable().index();
      table.string('status', 50).notNullable().index();
      table.bigInteger('booking_transaction_id').notNullable().index();
      table.bigInteger('refund_sub_transaction_id').nullable();
      table.jsonb('request').notNullable();
      table.jsonb('response').nullable();
      table.integer('status_code').nullable();
      table.decimal('response_time', 10, 2).nullable();
      table.integer('retry_count').defaultTo(0);
      table.text('error_details').nullable();
      table.timestamp('last_attempt_at', { useTz: true }).nullable();
      table.timestamp('completed_at', { useTz: true }).nullable();
      table.timestamp('created_at', { useTz: true }).nullable().index();
      table.timestamp('updated_at', { useTz: true }).nullable().index();
    });
  }

  public async down() {
    this.schema.dropTable(this.tableName);
  }
}
