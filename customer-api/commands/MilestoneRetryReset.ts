import { BaseCommand } from '@adonisjs/core/build/standalone';
import MilestoneResetQueueLog from 'App/Models/MilestoneResetQueueLog';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import MilestoneResetQueue from 'App/Queues/MilestoneResetQueue';

export default class MilestoneRetryReset extends BaseCommand {
  public static commandName = 'reward:retry-reset-milestones';

  public static description = 'Retry reset milestone';

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 100;

    try {
      const [{ count }] = await MilestoneResetQueueLog.query()
        .pojo<CountType>()
        .count('id')
        .where({ error: true })
        .andWhere(`${MilestoneResetQueueLog.queryColumn('retryCount')}`, '<=', 5);

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;

        const resetMilestone = await MilestoneResetQueueLog.query()
          .where({ error: true })
          .andWhere('retryCount', '<=', 5)
          .orderBy(MilestoneResetQueueLog.queryColumn('createdAt'))
          .offset(offset)
          .limit(batchSize);

        for (const [entry, resetMilestoneLog] of resetMilestone.entries()) {
          await MilestoneResetQueue.retry({
            milestoneResetQueueLogId: resetMilestoneLog.id,
          });

          await MilestoneResetQueueLog.validateUpdate(resetMilestoneLog.id, {
            retryCount: (resetMilestoneLog.retryCount ?? 0) + 1,
          });
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
    } catch (error) {
      this.logger.error(error);
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
