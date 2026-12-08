import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  async up(): Promise<void> {
    this.schema.raw(`
      CREATE UNIQUE INDEX uq_rewards_summary_customer_source_usage
      ON tbl_rewards_summary (customer_id, source)
      WHERE type = 'USAGE'
    `);
  }

  async down(): Promise<void> {
    this.schema.raw('DROP INDEX IF EXISTS uq_rewards_summary_customer_source_usage');
  }
}
