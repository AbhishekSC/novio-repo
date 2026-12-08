import { BaseSchema } from '@adonisjs/lucid/schema';

// Faithful port of tbl_customer_rewards_request_response_logs — the raw
// vendor (Edenred/Qwikcilver/Hubble) API audit log. Migrated per explicit
// decision, even though the vendor calls themselves stay in customer-api.
export default class extends BaseSchema {
  protected tableName = 'tbl_customer_rewards_request_response_logs';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable();
      table.string('voucher_id', 255).notNullable();
      table.bigInteger('transaction_id').notNullable();
      table.string('step', 30).notNullable();
      table.string('voucher_partner', 30).notNullable();
      table.jsonb('request').nullable();
      table.text('request_raw').nullable();
      table.jsonb('response').nullable();
      table.text('response_raw').nullable();
      table.jsonb('error_details').nullable();
      table.string('error_code', 255).nullable();
      table.integer('http_status').nullable();
      table.integer('response_time').nullable();
      table.jsonb('meta').nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.index('transaction_id');
      table.index('customer_id');
      table.index('error_code');
      table.index('http_status');
      table.index('step');
      table.index('voucher_id');
      table.index('voucher_partner');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
