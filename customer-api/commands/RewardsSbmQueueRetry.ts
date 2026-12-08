import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SbmRewardsQueueLog from 'App/Models/SbmRewardsQueueLog';
import SbmRewardsQueue from 'App/Queues/SbmRewardsQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class RewardsSbmQueueRetry extends BaseCommand {
  public static commandName = 'rewards:sbm-queue-retry';

  public static description = 'Retry Rewards SBM queue';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'provide a id' })
  public id: number;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 500;
    try {
      const [{ count: totalCount }] = await SbmRewardsQueueLog.query()
        .count('*')
        .pojo<CountType>()
        .where(SbmRewardsQueueLog.columnName('error'), true)
        .andWhere(SbmRewardsQueueLog.queryColumn('retryCount'), '<', 5)
        .if(this.id, (ifQuery) => {
          ifQuery.andWhere(SbmRewardsQueueLog.queryColumn('id'), this.id);
        });

      const totalBatches = Math.ceil(totalCount / batchSize);

      for (let i = 0; i < totalBatches; i++) {
        const offset = i * batchSize;

        const sbmRewardsQueueLogs = await SbmRewardsQueueLog.query()
          .select([SbmRewardsQueueLog.columnName('id'), SbmRewardsQueueLog.columnName('retryCount')])
          .where(SbmRewardsQueueLog.columnName('error'), true)
          .andWhere(SbmRewardsQueueLog.queryColumn('retryCount'), '<', 5)
          .if(this.id, (ifQuery) => {
            ifQuery.andWhere(SbmRewardsQueueLog.queryColumn('id'), this.id);
          })
          .orderBy(SbmRewardsQueueLog.queryColumn('createdAt'))
          .offset(offset)
          .limit(batchSize)
          .orderBy(SbmRewardsQueueLog.columnName('createdAt'), 'asc');

        for (const [entry, sbmRewardsQueueLog] of sbmRewardsQueueLogs.entries()) {
          try {
            await SbmRewardsQueue.retry({ sbmRewardsQueueLogId: sbmRewardsQueueLog.id });
            await SbmRewardsQueueLog.updateOneBy(
              {
                id: sbmRewardsQueueLog.id,
              },
              {
                retryCount: sbmRewardsQueueLog.retryCount + 1,
              },
            );
            this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + entry + 1, totalCount)}`);
          } catch (error) {
            this.logger.error(`Error occured ${sbmRewardsQueueLog.id}`);
          }
        }
      }
    } catch (error) {
      this.logger.error(error);
    }

    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
