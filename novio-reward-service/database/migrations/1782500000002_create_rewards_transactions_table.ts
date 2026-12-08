import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_transactions';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table.string('voucher_id', 100).nullable().index();
      table.string('type', 20).notNullable();
      table.string('source', 100).nullable();
      table.string('display_message', 255).nullable();
      table.decimal('amount', 12, 2).nullable();
      table.integer('coins').notNullable().defaultTo(0);
      table.string('status', 30).notNullable();
      table.boolean('is_coins_refunded').notNullable().defaultTo(false);
      table.integer('balance_before').nullable();
      table.integer('balance_after').nullable();
      table.integer('refunded_coins').nullable();
      table.string('purpose', 50).nullable();
      // cross-service reference to novio-api's PaymentTransaction — no local FK possible
      table.string('order_id', 50).nullable().index();
      table.string('upi_transaction_id', 100).nullable();
      table.jsonb('meta').nullable();
      table.boolean('is_deleted').notNullable().defaultTo(false);
      table.timestamp('earned_date').nullable();
      table.string('dcb_transaction_id', 100).nullable();
      table.string('dcb_entity_id', 100).nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
