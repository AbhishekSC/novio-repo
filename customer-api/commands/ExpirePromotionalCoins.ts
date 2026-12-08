import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

// Migrated to novio-reward-service (`reward:expire-promotional-coins`) —
// this tool only ever expired local RewardsSummary/RewardsTransaction/
// RewardsTransactionBreakup PROMOTIONAL-bucket rows, which now live in
// reward-service for the migrated EARN sources (referral, admin promo
// upload, milestone bonus). Kept here, commented out, until the cutover is
// confirmed stable — not deleted yet, matching every other migrated piece
// of this project.
export default class ExpirePromotionalCoins extends BaseCommand {
  public static commandName = 'reward:expire-promotional-coins';

  public static description =
    'MOVED to novio-reward-service (reward:expire-promotional-coins) — this command now only errors';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    throw new Error(
      'reward:expire-promotional-coins has moved to novio-reward-service as reward:expire-promotional-coins. ' +
        'Run it there instead — this command only ever touched local tables that no longer hold the real data for migrated sources.',
    );
  }

  // public async run(): Promise<void> {
  //   try {
  //     this.logger.info('PROCESS STARTED!!!');
  //     const batchSize = 100;
  //
  //     const currentDate = DateTime.now().startOf('day').toUTC().toSQL();
  //
  //     const [{ count }] = await RewardsSummary.query()
  //       .pojo<CountType>()
  //       .count('*')
  //       .where({ type: RewardsSummaryTypeEnum.PROMOTIONAL, status: RewardsSummaryStatusEnum.ACTIVE })
  //       .andWhere('end_date', '<', currentDate as string);
  //
  //     const loopSize = Math.ceil(count / batchSize);
  //
  //     for (let index = 0; index < loopSize; index++) {
  //       const summaries = await RewardsSummary.query()
  //         .where({ type: RewardsSummaryTypeEnum.PROMOTIONAL, status: RewardsSummaryStatusEnum.ACTIVE })
  //         .andWhere('end_date', '<', currentDate as string)
  //         .offset(index * batchSize)
  //         .limit(batchSize);
  //
  //       for (const [entry, coinSummary] of summaries.entries()) {
  //         try {
  //           const rewardsTransaction = await RewardsTransaction.validateCreate({
  //             customerId: coinSummary.customerId,
  //             coins: coinSummary.balance,
  //             source: coinSummary.source,
  //             type: RewardsTransactionTypeEnum.DEBIT,
  //             status: RewardsTransactionStatusEnum.COMPLETED,
  //             purpose: RewardsTransactionPurposeEnum.PROMO_EXPIRED,
  //           });
  //
  //           await RewardsSummaryService.updateRewardsSummary(coinSummary, {
  //             status: RewardsSummaryStatusEnum.EXPIRED,
  //           });
  //
  //           await RewardsTransactionBreakup.validateCreate({
  //             coins: coinSummary.balance,
  //             rewardsSummaryId: coinSummary.id,
  //             rewardsTransactionId: rewardsTransaction.id,
  //           });
  //
  //           await RewardsTransactionService.updateBalanceBeforeAndAfterValue(rewardsTransaction);
  //         } catch (error) {
  //           this.logger.error(`Error updating Expiry for Reward summary ID ${coinSummary.id}, error: ${error}`);
  //         }
  //         this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
  //       }
  //     }
  //   } catch (error) {
  //     this.logger.error(error);
  //   }
  //   this.logger.info('PROCESS STOPPED!!!');
  // }
}
