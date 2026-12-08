import { BaseCommand } from '@adonisjs/core/ace';
import { DateTime } from 'luxon';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import {
  RewardsSummaryStatusEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';

// Faithful port of customer-api's commands/ExpirePromotionalCoins.ts
// (`reward:expire-promotional-coins`). Fully self-contained — no customer-api
// data needed — since it only ever reads/writes reward-service's own Promo
// buckets. Runs natively here rather than via a Kafka hop, unlike every other
// migrated path, because there is nothing for customer-api to resolve first.
export default class ExpirePromotionalCoins extends BaseCommand {
  public static commandName = 'reward:expire-promotional-coins';
  public static description = 'Expire Promotional coin buckets past their end_date, matching customer-api exactly';
  public static options = { startApp: true };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 100;
    const currentDate = DateTime.now().startOf('day').toUTC().toSQL();

    const countResult = await RewardsSummary.query()
      .where('type', RewardsSummaryTypeEnum.PROMOTIONAL)
      .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
      .andWhere('endDate', '<', currentDate as string)
      .count('* as total')
      .first();
    const count = Number((countResult as unknown as { $extras: { total: string } })?.$extras?.total ?? 0);

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const summaries = await RewardsSummary.query()
        .where('type', RewardsSummaryTypeEnum.PROMOTIONAL)
        .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
        .andWhere('endDate', '<', currentDate as string)
        .offset(index * batchSize)
        .limit(batchSize);

      for (const coinSummary of summaries) {
        try {
          const rewardsTransaction = await RewardsTransaction.create({
            customerId: coinSummary.customerId,
            coins: coinSummary.balance,
            source: coinSummary.source,
            type: RewardsTransactionTypeEnum.DEBIT,
            status: RewardsTransactionStatusEnum.COMPLETED,
            purpose: RewardsTransactionPurposeEnum.PROMO_EXPIRED,
            isDeleted: false,
          });

          coinSummary.status = RewardsSummaryStatusEnum.EXPIRED;
          await coinSummary.save();

          await RewardsTransactionBreakup.create({
            coins: coinSummary.balance,
            rewardsSummaryId: coinSummary.id,
            rewardsTransactionId: rewardsTransaction.id,
            isDeleted: false,
          });
        } catch (error) {
          this.logger.error(`Error updating Expiry for Reward summary ID ${coinSummary.id}, error: ${error}`);
        }
      }
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
