import { BaseCommand } from '@adonisjs/core/build/standalone';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';
import EarnedRewardsQueue from 'App/Queues/EarnedRewardsQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class EarnedRewardsRetry extends BaseCommand {
  public static commandName = 'rewards:earned-rewards-retry';

  public static description = 'To Retry error cases of Earned Reward Processing';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 500;

    try {
      const [{ count }] = await EarnedRewardsQueueLog.query()
        .pojo<CountType>()
        .count('id')
        .where({ error: true })
        .orderBy(EarnedRewardsQueueLog.queryColumn('createdAt'))
        .andWhere('retryCount', '<', 5);

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;

        const earnedRewardQueueLogs = await EarnedRewardsQueueLog.query()
          .where({ error: true })
          .andWhere('retryCount', '<', 5)
          .orderBy(EarnedRewardsQueueLog.queryColumn('createdAt'))
          .offset(offset)
          .limit(batchSize);

        for (const [entry, earnedRewardQueueLog] of earnedRewardQueueLogs.entries()) {
          await EarnedRewardsQueue.retry({
            earnedRewardsQueueLogId: earnedRewardQueueLog.id,
          });

          await EarnedRewardsQueueLog.updateOneBy(
            { id: earnedRewardQueueLog.id },
            {
              retryCount: earnedRewardQueueLog.retryCount + 1,
            },
          );
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
    } catch (error) {
      this.logger.error(error);
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
