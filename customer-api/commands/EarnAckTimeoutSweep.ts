import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';

// Fallback for SBM earn batches that never get an EARN_ACK back from
// reward-service (crashed mid-processing, message lost, etc.) — without
// this, such a row stays awaitingRewardServiceAck forever, invisible to
// rewards:earned-rewards-retry (which only looks at error=true). Flips it
// to error=true so that existing retry command can pick it up. Meant to be
// run on an external schedule (cron/k8s CronJob).
export default class EarnAckTimeoutSweep extends BaseCommand {
  public static commandName = 'rewards:earn-ack-timeout-sweep';

  public static description = 'Fail and hand off SBM earn rows stuck waiting on a reward-service ack';

  @flags.number({ description: 'Minutes to wait before treating a row as timed out. Defaults to 30' })
  public timeoutMinutes: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const cutoff = DateTime.local().minus({ minutes: this.timeoutMinutes ?? 30 });

    const stuckLogs = await EarnedRewardsQueueLog.query()
      .where('awaitingRewardServiceAck', true)
      .andWhere('processed', false)
      .andWhere('createdAt', '<', cutoff.toSQL() as string);

    for (const log of stuckLogs) {
      Object.assign(log, {
        awaitingRewardServiceAck: false,
        error: true,
        errorAt: DateTime.local(),
        errorDetails: { error: 'Timed out waiting for reward-service acknowledgement' },
      });
      await log.save();
    }

    this.logger.info(
      `Timed out ${stuckLogs.length} SBM earn row(s) older than ${this.timeoutMinutes ?? 30} minutes`,
    );
  }
}
