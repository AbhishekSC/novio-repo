import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_earned_rewards_queue_logs';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').nullable().index();
      // set only once processing succeeds — nullable, FK to a row in this same DB
      table.bigInteger('reward_transaction_id').nullable().references('id').inTable('tbl_rewards_transactions');
      table.bigInteger('source_rewards_queue_log_id').nullable();
      table.string('source', 30).notNullable().index();
      // the real idempotency key — bankRef/txnId extracted from the raw payload at insert time.
      // UPI's own upstream event has no dedup key at all, so this is enforced here, not inherited.
      table.string('source_reference', 150).notNullable();
      table.jsonb('payload').notNullable();
      table.timestamp('rewards_earned_date').nullable();
      table.boolean('processed').notNullable().defaultTo(false);
      table.timestamp('processed_at').nullable();
      table.boolean('error').notNullable().defaultTo(false);
      table.timestamp('error_at').nullable();
      table.jsonb('error_details').nullable();
      table.integer('retry_count').notNullable().defaultTo(0);
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.unique(['source', 'source_reference']);
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
