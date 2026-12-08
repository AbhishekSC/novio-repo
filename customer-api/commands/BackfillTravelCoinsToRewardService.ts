import { BaseCommand } from '@adonisjs/core/build/standalone';
import Env from '@ioc:Adonis/Core/Env';
import axios from 'axios';
import RewardsSummary from 'App/Models/RewardsSummary';
import { TRAVEL_PROMO_COINS_SOURCE } from 'Contracts/constants/OnArrival';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';

// One-time cutover step, same shape as reward-block-list:backfill: the
// original Registration/SBM/UPI/DCB/IOB RewardsSummary migration never
// covered OnArrival's buckets (TRAVEL_PROMO_COINS_SOURCE, FLIGHTS) since
// OnArrival wasn't in scope yet. This replays every such row through
// reward-service's idempotent (legacyId-keyed) backfill endpoint — safe to
// run more than once, already-migrated rows are a no-op.
export default class BackfillTravelCoinsToRewardService extends BaseCommand {
  public static commandName = 'reward-summary:backfill-travel-coins';
  public static description =
    'One-time backfill: replays every Travel-Promo-Coins/FLIGHTS RewardsSummary row to reward-service';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const rows = await RewardsSummary.query().whereIn('source', [
      TRAVEL_PROMO_COINS_SOURCE,
      RewardsSourceEnum.FLIGHTS,
    ]);
    this.logger.info(`Found ${rows.length} row(s) to backfill.`);

    const client = axios.create({
      baseURL: Env.get('REWARD_SERVICE_BASE_URL'),
      headers: { 'x-api-key': Env.get('REWARD_SERVICE_API_KEY') },
      validateStatus: () => true,
    });

    let migrated = 0;
    let alreadyMigrated = 0;
    let failed = 0;

    for (const row of rows) {
      const response = await client.post('/reward-api/v1/rewards-summary/backfill', {
        legacyId: row.id,
        customerId: row.customerId,
        type: row.type,
        source: row.source,
        coins: row.coins,
        hold: row.hold,
        spent: row.spent,
        status: row.status,
        startDate: row.startDate?.toISO() ?? undefined,
        endDate: row.endDate?.toISO() ?? undefined,
      });

      if (response.status >= 400) {
        this.logger.error(`Row ${row.id} failed: ${response.status} ${JSON.stringify(response.data)}`);
        failed++;
        continue;
      }

      if (response.data?.alreadyMigrated) {
        alreadyMigrated++;
      } else {
        migrated++;
      }
    }

    this.logger.success(
      `Backfill complete: ${migrated} migrated, ${alreadyMigrated} already migrated, ${failed} failed (of ${rows.length}).`,
    );
    if (failed > 0) {
      this.exitCode = 1;
    }
  }
}
