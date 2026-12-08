import { BaseCommand, flags } from '@adonisjs/core/ace';
import pg from 'pg';
import CustomerCardTierCache from '#models/customer_card_tier_cache';
import { type CardSummaryType } from '#types/customer_card_tier';
import { DateTime } from 'luxon';

// One-time historical data migration: copies customer card statuses and thresholds
// (SBM, DCB, YES Bank, IOB) from customer-api's database into reward-service's
// tbl_customer_card_tier_cache.
//
// Reads from a SEPARATE source database via env vars (LEGACY_DB_*) or falls back
// to local db connection if specified. Safe to re-run (idempotent upsert).
export default class BackfillCustomerCardTier extends BaseCommand {
  public static commandName = 'reward:backfill-customer-card-tier';

  public static description =
    'One-time backfill of customer card tier data (SBM, DCB, Yes Bank, IOB) from customer-api into local tier cache';

  public static options = { startApp: true };

  @flags.boolean({ description: 'Report counts without writing anything' })
  declare dryRun: boolean;

  @flags.number({ description: 'Specific customer ID to backfill' })
  declare customerId: number;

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
      await this.backfillCardTiers();
    } finally {
      await this.sourcePool.end();
    }

    this.logger.info('CUSTOMER CARD TIER BACKFILL COMPLETE');
  }

  private async backfillCardTiers(): Promise<void> {
    let query = `
      SELECT 
        c.id as customer_id,
        c.code as novio_code,
        sbm.card_issued as sbm_card_issued,
        sbm.credit_card_threshold as sbm_threshold,
        sbm.card_issued_date as sbm_card_issued_date,
        sbm_sum.card_closed as sbm_card_closed,
        dcb.card_issued as dcb_card_issued,
        dcb.credit_card_threshold as dcb_threshold,
        dcb.card_issued_date as dcb_card_issued_date,
        dcb.entity_id as dcb_entity_id,
        dcb_sum.card_closed as dcb_card_closed,
        yes.is_card_issued as yes_card_issued,
        yes.card_issued_date as yes_card_issued_date,
        iob.card_issued as iob_card_issued,
        iob.card_issued_date as iob_card_issued_date,
        iob.meta as iob_meta
      FROM tbl_customers c
      LEFT JOIN tbl_sbm_customer_details sbm ON sbm.customer_id = c.id
      LEFT JOIN tbl_customer_sbm_summaries sbm_sum ON sbm_sum.customer_id = c.id
      LEFT JOIN tbl_dcb_customer_details dcb ON dcb.customer_id = c.id
      LEFT JOIN tbl_customer_dcb_summaries dcb_sum ON dcb_sum.customer_id = c.id
      LEFT JOIN tbl_yes_bank_customer_details yes ON yes.customer_id = c.id
      LEFT JOIN tbl_iob_customer_details_novio iob ON iob.customer_id = c.id
      WHERE (sbm.card_issued = true
         OR dcb.card_issued = true
         OR yes.is_card_issued = true
         OR iob.card_issued = true)
    `;

    const params: unknown[] = [];
    if (this.customerId) {
      query += ' AND c.id = $1';
      params.push(this.customerId);
    }

    const { rows } = await this.sourcePool.query(query, params);
    this.logger.info(`Found ${rows.length} cardholders in legacy customer-api`);

    let upsertedCount = 0;

    for (const row of rows) {
      const sbmIssued = !!row.sbm_card_issued && !row.sbm_card_closed;
      const dcbIssued = !!row.dcb_card_issued && !row.dcb_card_closed;
      const yesIssued = !!row.yes_card_issued;
      const iobIssued = !!row.iob_card_issued;

      const rawIobMeta = typeof row.iob_meta === 'string' ? JSON.parse(row.iob_meta) : (row.iob_meta ?? {});
      const iobFd = rawIobMeta?.fdAmount ? Number(rawIobMeta.fdAmount) : undefined;

      const cardSummary: CardSummaryType = {
        sbm: {
          cardIssued: sbmIssued,
          creditCardThreshold: row.sbm_threshold ? Number(row.sbm_threshold) : undefined,
          cardClosed: !!row.sbm_card_closed,
        },
        dcb: {
          cardIssued: dcbIssued,
          creditCardThreshold: row.dcb_threshold ? Number(row.dcb_threshold) : undefined,
          cardClosed: !!row.dcb_card_closed,
          entityId: row.dcb_entity_id || undefined,
        },
        yesBank: {
          isCardIssued: yesIssued,
        },
        iob: {
          isCardIssued: iobIssued,
          fdAmount: iobFd,
        },
      };

      const rawIssuedDate =
        row.sbm_card_issued_date || row.dcb_card_issued_date || row.yes_card_issued_date || row.iob_card_issued_date;

      const cardIssuedDate = rawIssuedDate ? DateTime.fromJSDate(new Date(rawIssuedDate)) : null;

      if (this.dryRun) {
        upsertedCount++;
        continue;
      }

      await CustomerCardTierCache.updateOrCreate(
        { customerId: Number(row.customer_id) },
        {
          novioCode: row.novio_code || `NOVIO_${row.customer_id}`,
          cardSummary,
          cardIssuedDate,
        },
      );

      upsertedCount++;
    }

    this.logger.info(`CustomerCardTierCache: ${upsertedCount} cardholders successfully backfilled/updated`);
  }
}
