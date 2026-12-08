import { BaseSchema } from '@adonisjs/lucid/schema';

export default class extends BaseSchema {
  async up(): Promise<void> {
    this.schema.raw(`
      CREATE UNIQUE INDEX uq_customer_rewards_invoice_number
      ON tbl_customer_rewards (invoice_number)
      WHERE invoice_number IS NOT NULL
    `);
  }

  async down(): Promise<void> {
    this.schema.raw('DROP INDEX IF EXISTS uq_customer_rewards_invoice_number');
  }
}
