import { BaseSchema } from '@adonisjs/lucid/schema';

// Faithful port of customer-api's tbl_customer_rewards (CustomerReward).
// documentId/transactionId (PaymentTransaction, customer-api-owned) stay as
// plain indexed bigints — cross-service references, no FK constraint here,
// same pattern as RewardsTransaction.orderId elsewhere in this service.
export default class extends BaseSchema {
  protected tableName = 'tbl_customer_rewards';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable();
      table.string('voucher_id', 255).notNullable();
      table.string('transaction_status', 255).notNullable();
      table.timestamp('start_date').nullable();
      table.timestamp('expiry_date').nullable();
      table.integer('amount').notNullable();
      table.integer('coins').notNullable();
      table.string('remark', 255).nullable();
      table.jsonb('meta').nullable();
      table.string('order_id', 255).nullable();
      table.string('status', 255).notNullable();
      table.jsonb('redemption_details').nullable();
      table.jsonb('voucher_details').nullable();
      table.boolean('is_deleted').defaultTo(false);
      table.boolean('is_sbm_coin_usage_synced').defaultTo(false);
      table.bigInteger('transaction_id').notNullable();
      table.bigInteger('reward_transaction_id').notNullable();
      table.bigInteger('invoice_number').nullable();
      table.bigInteger('document_id').nullable();
      table.boolean('is_dcb_coin_usage_synced').defaultTo(false);
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.index('transaction_id');
      table.index('customer_id');
      table.index('document_id');
      table.index('expiry_date');
      table.index('invoice_number');
      table.index('is_dcb_coin_usage_synced');
      table.index('is_deleted');
      table.index('is_sbm_coin_usage_synced');
      table.index('order_id');
      table.index('reward_transaction_id');
      table.index('start_date');
      table.index('status');
      table.index('transaction_status');
      table.index('voucher_id');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
