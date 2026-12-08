import { BaseSchema } from '@adonisjs/lucid/schema';

// Supports a one-time backfill of pre-cutover historical data from
// customer-api's local RewardsTransaction/RewardsSummary/RewardsTransactionBreakup
// tables. legacy_id records the original customer-api row id, so the backfill
// script can detect and skip already-imported rows on re-run, and so
// RewardsTransactionBreakup rows can be remapped to the new local ids.
export default class extends BaseSchema {
  async up(): Promise<void> {
    this.schema.alterTable('tbl_rewards_transactions', (table) => {
      table.bigInteger('legacy_id').nullable().unique();
    });
    this.schema.alterTable('tbl_rewards_summary', (table) => {
      table.bigInteger('legacy_id').nullable().unique();
    });
    this.schema.alterTable('tbl_rewards_transaction_breakups', (table) => {
      table.bigInteger('legacy_id').nullable().unique();
    });
  }

  async down(): Promise<void> {
    this.schema.alterTable('tbl_rewards_transactions', (table) => {
      table.dropColumn('legacy_id');
    });
    this.schema.alterTable('tbl_rewards_summary', (table) => {
      table.dropColumn('legacy_id');
    });
    this.schema.alterTable('tbl_rewards_transaction_breakups', (table) => {
      table.dropColumn('legacy_id');
    });
  }
}
