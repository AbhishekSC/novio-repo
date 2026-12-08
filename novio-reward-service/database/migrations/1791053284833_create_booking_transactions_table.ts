import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_booking_transactions';

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table.bigInteger('transaction_id').nullable().index('tbl_booking_transactions_airpay_transaction_id_index');
      table.string('on_arrival_order_id', 100).nullable().index();
      table.string('booking_reference', 100).nullable();
      table.decimal('base_amount', 10, 2).notNullable();
      table.decimal('convenience_fee', 10, 2).defaultTo(0);
      table.decimal('discount_amount', 10, 2).defaultTo(0);
      table.integer('coins_redeemed').defaultTo(0);
      table.integer('coins_refunded').defaultTo(0);
      table.decimal('coins_redeemed_value', 10, 2).defaultTo(0);
      table.decimal('final_amount', 10, 2).notNullable();
      table.decimal('effective_amount', 10, 2).notNullable().defaultTo(0);
      table.string('coins_earned_status', 50).nullable().index();
      table.integer('coins_earned').defaultTo(0);
      table.date('fulfillment_date').nullable().index();
      table.timestamp('coins_credited_at', { useTz: true }).nullable().index();
      table.string('transaction_status', 50).notNullable().index();
      table.string('booking_status', 50).nullable().index();
      table.jsonb('flight_details').nullable();
      table.jsonb('meta').nullable();
      table.timestamp('created_at', { useTz: true }).nullable().index();
      table.timestamp('updated_at', { useTz: true }).nullable().index();
      table.timestamp('deleted_at', { useTz: true }).nullable();
      table.bigInteger('rewards_transaction_id').nullable().index('idx_booking_transactions_rewards_transaction_id');
      table.string('on_arrival_transaction_id', 100).nullable().index();
      table.string('utr', 100).nullable().index();
      table.string('rrn', 100).nullable().index();
      table.date('date_of_travel').nullable();
      table.decimal('base_fare', 10, 2).defaultTo(0);
      table.decimal('tax_amount', 10, 2).defaultTo(0);
      table.decimal('amount_refunded', 10, 2).defaultTo(0);
      table.string('payment_cancellation_type', 50).nullable().index();
      table.boolean('is_sbm_coin_usage_synced').defaultTo(false).index();
    });
  }

  public async down() {
    this.schema.dropTable(this.tableName);
  }
}
