import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_summary';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable().index();
      table.string('type', 50).notNullable();
      table.string('source', 100).nullable();
      table.integer('coins').notNullable().defaultTo(0);
      table.integer('hold').notNullable().defaultTo(0);
      table.integer('spent').notNullable().defaultTo(0);
      table.integer('balance').notNullable().defaultTo(0);
      table.string('status', 50).nullable();
      table.timestamp('start_date').nullable();
      table.timestamp('end_date').nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
