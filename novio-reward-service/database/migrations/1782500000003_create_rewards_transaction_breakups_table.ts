import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_transaction_breakups';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('rewards_transaction_id')
        .notNullable()
        .references('id')
        .inTable('tbl_rewards_transactions')
        .onDelete('CASCADE');
      table
        .bigInteger('rewards_summary_id')
        .notNullable()
        .references('id')
        .inTable('tbl_rewards_summary')
        .onDelete('CASCADE');
      table.integer('coins').notNullable().defaultTo(0);
      table.integer('refunded_coins').nullable();
      table.boolean('is_deleted').notNullable().defaultTo(false);
      table.timestamp('created_at');
      table.timestamp('updated_at');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
