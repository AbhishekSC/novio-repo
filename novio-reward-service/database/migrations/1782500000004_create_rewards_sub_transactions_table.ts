import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_sub_transactions';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table
        .bigInteger('rewards_transaction_id')
        .notNullable()
        .references('id')
        .inTable('tbl_rewards_transactions')
        .onDelete('CASCADE');
      table.string('type', 20).notNullable();
      table.string('refund_id', 100).nullable();
      table.integer('coins').notNullable().defaultTo(0);
      table.string('purpose', 50).nullable();
      table.string('status', 30).notNullable();
      table.integer('balance_before').nullable();
      table.integer('balance_after').nullable();
      table.jsonb('meta').nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
