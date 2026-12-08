import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import { DateTime } from 'luxon';
import RewardsSummary from '#models/rewards_summary';
import { RewardsSummaryStatusEnum, RewardsSummaryTypeEnum } from '#contracts/enums/rewards';

// One-time historical-balance backfill (same shape as the original
// Registration/SBM/UPI/DCB/IOB migration into this table) — for buckets
// that were never part of that migration, namely OnArrival's
// TRAVEL_PROMO_COINS_SOURCE and FLIGHTS-sourced rows. Each row is created
// with legacyId = the original customer-api row id; the unique constraint
// on legacy_id makes this idempotent — replaying an already-migrated row
// is a safe no-op, not a duplicate.
export default class RewardsSummaryBackfillController {
  public async backfill({ request, response }: HttpContext): Promise<void> {
    const payload = await vine
      .compile(
        vine.object({
          legacyId: vine.number(),
          customerId: vine.number(),
          type: vine.enum(Object.values(RewardsSummaryTypeEnum)),
          source: vine.string(),
          coins: vine.number(),
          hold: vine.number(),
          spent: vine.number(),
          status: vine.enum(Object.values(RewardsSummaryStatusEnum)).optional(),
          startDate: vine.string().optional(),
          endDate: vine.string().optional(),
        }),
      )
      .validate(request.body());

    const existing = await RewardsSummary.query().where('legacyId', payload.legacyId).first();
    if (existing) {
      response.status(200).send({ alreadyMigrated: true, id: existing.id });
      return;
    }

    try {
      const row = await RewardsSummary.create({
        legacyId: payload.legacyId,
        customerId: payload.customerId,
        type: payload.type as RewardsSummaryTypeEnum,
        source: payload.source,
        coins: payload.coins,
        hold: payload.hold,
        spent: payload.spent,
        status: payload.status as RewardsSummaryStatusEnum | undefined,
        startDate: payload.startDate ? DateTime.fromISO(payload.startDate) : null,
        endDate: payload.endDate ? DateTime.fromISO(payload.endDate) : null,
      });
      response.status(201).send({ alreadyMigrated: false, id: row.id });
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code === '23505') {
        const raceWinner = await RewardsSummary.query().where('legacyId', payload.legacyId).firstOrFail();
        response.status(200).send({ alreadyMigrated: true, id: raceWinner.id });
        return;
      }
      throw error;
    }
  }
}
