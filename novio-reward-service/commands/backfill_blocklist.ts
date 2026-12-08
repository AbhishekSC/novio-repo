/**
 * One-time backfill: copies all rows from customer-api's
 * tbl_reward_redemption_block_lists into reward-service's local replica.
 *
 * Usage:
 *   node ace backfill:blocklist
 *
 * Safe to re-run — uses updateOrCreate (upsert by customerId).
 * Must be run BEFORE the new code goes live in production.
 */
import { BaseCommand } from '@adonisjs/core/ace';
import { Client } from 'pg';
import RewardRedemptionBlockList from '#models/reward_redemption_block_list';

export default class BackfillBlocklist extends BaseCommand {
  public static commandName = 'backfill:blocklist';
  public static description =
    'One-time backfill of tbl_reward_redemption_block_lists from customer-api DB';
  public static options = { startApp: true };

  public async run() {
    const sourceConnectionString =
      process.env.CUSTOMER_API_DATABASE_URL ||
      'postgres://postgres:postgres@localhost:5432/novio';

    this.logger.info('Connecting to customer-api database...');
    const sourceClient = new Client({ connectionString: sourceConnectionString });
    await sourceClient.connect();

    try {
      // 1. Count source rows
      const countRes = await sourceClient.query(
        'SELECT COUNT(*) as total FROM tbl_reward_redemption_block_lists',
      );
      const total = Number(countRes.rows[0].total);
      this.logger.info(`Found ${total} blocked customers in customer-api.`);

      if (total === 0) {
        this.logger.success('Nothing to backfill — block list is empty.');
        return;
      }

      // 2. Stream in pages of 500
      const pageSize = 500;
      let offset = 0;
      let inserted = 0;

      while (offset < total) {
        const res = await sourceClient.query(
          'SELECT customer_id, reason FROM tbl_reward_redemption_block_lists ORDER BY id LIMIT $1 OFFSET $2',
          [pageSize, offset],
        );

        for (const row of res.rows) {
          await RewardRedemptionBlockList.updateOrCreate(
            { customerId: Number(row.customer_id) },
            { reason: row.reason || 'Blocked by Admin' },
          );
          inserted++;
        }

        this.logger.info(`  Processed ${Math.min(offset + pageSize, total)} / ${total}`);
        offset += pageSize;
      }

      this.logger.success(`✅ Backfill complete. ${inserted} blocked customers synced.`);
    } finally {
      await sourceClient.end();
    }
  }
}
