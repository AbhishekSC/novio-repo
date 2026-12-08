import { BaseCommand, flags } from '@adonisjs/core/ace';
import pg from 'pg';
import db from '@adonisjs/lucid/services/db';

// One-time historical data migration: copies pre-cutover RewardsSummary,
// RewardsTransaction, and RewardsTransactionBreakup rows from customer-api's
// local database into reward-service's, for exactly the sources/purposes
// whose write paths have already been cut over (SBM/UPI/DCB/IOB, plus the
// Promo bucket mechanism: referral, milestone bonus, admin promo uploads,
// and the historical 'Registration'/'promo 01' rows). Idempotent — safe to
// re-run, since each row is tagged with legacy_id (the original customer-api
// row id) and already-imported rows are detected and skipped.
//
// Reads from a SEPARATE source database via env vars (LEGACY_DB_*) — this is
// a one-time tool, not a permanent connection this service otherwise needs.
export default class BackfillCoinLedgerHistory extends BaseCommand {
  public static commandName = 'reward:backfill-coin-ledger-history';
  public static description =
    'One-time backfill of pre-cutover RewardsTransaction/RewardsSummary/RewardsTransactionBreakup history from customer-api';
  public static options = { startApp: true };

  @flags.boolean({ description: 'Report counts without writing anything' })
  declare dryRun: boolean;

  private sourcePool!: pg.Pool;

  private async connectSource(): Promise<void> {
    const required = ['LEGACY_DB_HOST', 'LEGACY_DB_PORT', 'LEGACY_DB_USER', 'LEGACY_DB_PASSWORD', 'LEGACY_DB_NAME'];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length) {
      throw new Error(`Missing required env vars for source DB connection: ${missing.join(', ')}`);
    }

    this.sourcePool = new pg.Pool({
      host: process.env.LEGACY_DB_HOST,
      port: Number(process.env.LEGACY_DB_PORT),
      user: process.env.LEGACY_DB_USER,
      password: process.env.LEGACY_DB_PASSWORD,
      database: process.env.LEGACY_DB_NAME,
    });
    await this.sourcePool.query('select 1');
  }

  public async run(): Promise<void> {
    await this.connectSource();

    try {
      const summaryIdMap = await this.backfillSummaries();
      const transactionIdMap = await this.backfillTransactions();
      await this.backfillBreakups(summaryIdMap, transactionIdMap);
    } finally {
      await this.sourcePool.end();
    }

    this.logger.info('BACKFILL COMPLETE');
  }

  // legacy RewardsSummary.id -> new reward-service RewardsSummary.id
  private async backfillSummaries(): Promise<Map<number, number>> {
    const idMap = new Map<number, number>();

    const { rows } = await this.sourcePool.query(`
      select id, customer_id, type, source, coins, hold, spent, balance, status, start_date, end_date, created_at, updated_at
      from tbl_rewards_summary
      where (source in ('SBM', 'UPI', 'DCB', 'IOB') or type = 'PROMOTIONAL')
        and (source is distinct from 'Travel Promo Coins')
    `);
    this.logger.info(`RewardsSummary: ${rows.length} legacy rows in scope`);

    for (const row of rows) {
      const existing = await db
        .from('tbl_rewards_summary')
        .where('legacy_id', row.id)
        .select('id')
        .first();

      if (existing) {
        idMap.set(row.id, existing.id);
        continue;
      }

      if (this.dryRun) {
        continue;
      }

      const [inserted] = await db
        .table('tbl_rewards_summary')
        .insert({
          customer_id: row.customer_id,
          type: row.type,
          source: row.source,
          coins: row.coins,
          hold: row.hold ?? 0,
          spent: row.spent ?? 0,
          balance: row.balance,
          status: row.status,
          start_date: row.start_date,
          end_date: row.end_date,
          legacy_id: row.id,
          created_at: row.created_at,
          updated_at: row.updated_at,
        })
        .returning('id');
      idMap.set(row.id, inserted.id);
    }

    this.logger.info(`RewardsSummary: ${idMap.size} rows migrated/already-present`);
    return idMap;
  }

  // legacy RewardsTransaction.id -> new reward-service RewardsTransaction.id
  private async backfillTransactions(): Promise<Map<number, number>> {
    const idMap = new Map<number, number>();

    const { rows } = await this.sourcePool.query(`
      select id, customer_id, voucher_id, type, source, display_message, amount, coins, status,
             is_coins_refunded, balance_before, balance_after, refunded_coins, purpose, meta,
             is_deleted, earned_date, dcb_transaction_id, dcb_entity_id, upi_transaction_id,
             created_at, updated_at
      from tbl_rewards_transactions t
      where (
        source in ('SBM', 'UPI', 'DCB', 'IOB')
        or purpose in ('PROMO_EARNED', 'PROMO_EXPIRED')
        -- Also catch a voucher-purchase BURN debit that drew from a migrated
        -- bucket (e.g. a Promo bucket) even though its own source/purpose
        -- label doesn't match above — the source/purpose filter alone would
        -- miss it, since a burn's own source column isn't set to a bank name.
        or exists (
          select 1
          from tbl_rewards_transaction_breakups b
          join tbl_rewards_summary s on s.id = b.rewards_summary_id
          where b.rewards_transaction_id = t.id
            and (s.source in ('SBM', 'UPI', 'DCB', 'IOB') or (s.type = 'PROMOTIONAL' and s.source is distinct from 'Travel Promo Coins'))
        )
      )
      and (source is distinct from 'Travel Promo Coins')
    `);
    this.logger.info(`RewardsTransaction: ${rows.length} legacy rows in scope`);

    for (const row of rows) {
      const existing = await db
        .from('tbl_rewards_transactions')
        .where('legacy_id', row.id)
        .select('id')
        .first();

      if (existing) {
        idMap.set(row.id, existing.id);
        continue;
      }

      if (this.dryRun) {
        continue;
      }

      const [inserted] = await db
        .table('tbl_rewards_transactions')
        .insert({
          customer_id: row.customer_id,
          voucher_id: row.voucher_id,
          type: row.type,
          source: row.source,
          display_message: row.display_message,
          amount: row.amount,
          coins: row.coins,
          status: row.status,
          is_coins_refunded: row.is_coins_refunded,
          balance_before: row.balance_before,
          balance_after: row.balance_after,
          refunded_coins: row.refunded_coins,
          purpose: row.purpose,
          meta: row.meta,
          is_deleted: row.is_deleted,
          earned_date: row.earned_date,
          dcb_transaction_id: row.dcb_transaction_id,
          dcb_entity_id: row.dcb_entity_id,
          upi_transaction_id: row.upi_transaction_id,
          legacy_id: row.id,
          created_at: row.created_at,
          updated_at: row.updated_at,
        })
        .returning('id');
      idMap.set(row.id, inserted.id);
    }

    this.logger.info(`RewardsTransaction: ${idMap.size} rows migrated/already-present`);
    return idMap;
  }

  private async backfillBreakups(
    summaryIdMap: Map<number, number>,
    transactionIdMap: Map<number, number>,
  ): Promise<void> {
    const { rows } = await this.sourcePool.query(`
      select b.id, b.rewards_transaction_id, b.rewards_summary_id, b.coins, b.refunded_coins, b.is_deleted,
             b.created_at, b.updated_at
      from tbl_rewards_transaction_breakups b
      join tbl_rewards_summary s on s.id = b.rewards_summary_id
      where s.source in ('SBM', 'UPI', 'DCB', 'IOB')
        or (s.type = 'PROMOTIONAL' and s.source is distinct from 'Travel Promo Coins')
    `);
    this.logger.info(`RewardsTransactionBreakup: ${rows.length} legacy rows in scope`);

    let migrated = 0;
    let skippedUnmapped = 0;

    for (const row of rows) {
      const existing = await db
        .from('tbl_rewards_transaction_breakups')
        .where('legacy_id', row.id)
        .select('id')
        .first();
      if (existing) {
        migrated++;
        continue;
      }

      const newTransactionId = transactionIdMap.get(row.rewards_transaction_id);
      const newSummaryId = summaryIdMap.get(row.rewards_summary_id);
      if (!newTransactionId || !newSummaryId) {
        this.logger.warning(
          `Skipping breakup legacyId=${row.id}: unmapped transaction (${row.rewards_transaction_id}) or summary (${row.rewards_summary_id})`,
        );
        skippedUnmapped++;
        continue;
      }

      if (this.dryRun) {
        migrated++;
        continue;
      }

      await db.table('tbl_rewards_transaction_breakups').insert({
        rewards_transaction_id: newTransactionId,
        rewards_summary_id: newSummaryId,
        coins: row.coins,
        refunded_coins: row.refunded_coins,
        is_deleted: row.is_deleted,
        legacy_id: row.id,
        created_at: row.created_at,
        updated_at: row.updated_at,
      });
      migrated++;
    }

    this.logger.info(`RewardsTransactionBreakup: ${migrated} rows migrated/already-present, ${skippedUnmapped} skipped (unmapped)`);
  }
}
