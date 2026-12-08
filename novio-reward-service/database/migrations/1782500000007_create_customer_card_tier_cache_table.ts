import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_customer_card_tier_cache';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable();
      table.string('novio_code', 100).notNullable();
      table.jsonb('card_summary').notNullable().defaultTo('{}');
      table.timestamp('card_issued_date').nullable();
      table.string('user_category', 100).nullable();
      table.string('account_status', 50).nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.unique(['novio_code']);
      table.unique(['customer_id']);
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
