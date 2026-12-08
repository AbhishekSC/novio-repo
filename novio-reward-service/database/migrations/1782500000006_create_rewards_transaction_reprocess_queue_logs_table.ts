import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_transaction_reprocess_queue_logs';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table.string('voucher_id', 100).nullable();
      // cross-service reference to novio-api's PaymentTransaction, keyed by the stable orderId
      // (not the numeric PaymentTransaction.id, which reward-service can't dereference)
      table.string('order_id', 50).notNullable().index();
      table.boolean('processed').notNullable().defaultTo(false);
      table.timestamp('processed_at').nullable();
      table.boolean('error').notNullable().defaultTo(false);
      table.timestamp('error_at').nullable();
      table.jsonb('meta').nullable();
      table.jsonb('error_details').nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
