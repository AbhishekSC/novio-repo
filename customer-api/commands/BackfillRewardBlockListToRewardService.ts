import { BaseCommand } from '@adonisjs/core/build/standalone';
import RewardRedemptionBlockList from 'App/Models/RewardRedemptionBlockList';
import RewardBlockListSyncProducer from 'App/Kafka/Producers/RewardBlockListSyncProducer';

// One-time cutover step for the block-list migration: the @afterSave/@afterDelete
// hooks on RewardRedemptionBlockList only sync NEW writes to reward-service.
// Any customer blocked before those hooks existed has a row here that
// reward-service's local copy never received. This replays every currently
// blocked customer through the exact same producer the live hook uses, so
// reward-service's idempotent (updateOrCreate-keyed-on-customerId) consumer
// just upserts them — safe to run even for customers already synced live.
export default class BackfillRewardBlockListToRewardService extends BaseCommand {
  public static commandName = 'reward-block-list:backfill';
  public static description =
    'One-time backfill: replays every currently blocked customer to reward-service (run once during cutover)';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const rows = await RewardRedemptionBlockList.all();
    this.logger.info(`Found ${rows.length} blocked customer(s) to backfill.`);

    let synced = 0;
    for (const row of rows) {
      await RewardBlockListSyncProducer.sendWithRetry({
        customerId: row.customerId,
        reason: row.reason,
        isDeleted: false,
      });
      synced++;
    }

    this.logger.success(`Backfill complete: ${synced}/${rows.length} rows forwarded to reward-service.`);
  }
}
