import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  protected tableName = 'tbl_rewards_assignment_queue_logs';

  async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('customer_id').notNullable();
      table.string('voucher_id', 255).notNullable();
      table.bigInteger('transaction_id').notNullable().unique();
      table.string('assignment_status', 255).notNullable();
      table.string('voucher_partner', 255).notNullable();
      table.boolean('processed').defaultTo(false);
      table.timestamp('processed_at').nullable();
      table.boolean('error').defaultTo(false);
      table.timestamp('error_at').nullable();
      table.text('error_details').nullable();
      table.integer('retry_count').defaultTo(0);
      table.text('remark').nullable();
      table.timestamp('created_at');
      table.timestamp('updated_at');

      table.index('assignment_status');
      table.index('customer_id');
      table.index('error');
      table.index('retry_count');
      table.index('voucher_id');
      table.index('voucher_partner');
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
