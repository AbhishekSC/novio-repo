import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import DcbEarnedRewardsRow from 'App/Models/DcbEarnedRewardsRow';
import DcbEarnedRewardsQueue from 'App/Queues/DcbEarnedRewardsQueue';

// Fallback for rows that never get a DCB_EARN_ACK back from reward-service
// (crashed mid-processing, message lost, etc.) — without this, a file with
// even one such row would stay AWAITING_REWARD_SERVICE_ACK forever and never
// get its completion report/email. Meant to be run on an external schedule
// (cron/k8s CronJob), same convention as rewards:assignment-retry.
export default class DcbEarnAckTimeoutSweep extends BaseCommand {
  public static commandName = 'dcb:earn-ack-timeout-sweep';

  public static description = 'Fail and finalize DCB earn rows stuck waiting on a reward-service ack';

  @flags.number({ description: 'Minutes to wait before treating a row as timed out. Defaults to 30' })
  public timeoutMinutes: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const cutoff = DateTime.local().minus({ minutes: this.timeoutMinutes ?? 30 });

    const stuckRows = await DcbEarnedRewardsRow.query()
      .where(DcbEarnedRewardsRow.columnName('processingStatus'), 'AWAITING_REWARD_SERVICE_ACK')
      .andWhere(DcbEarnedRewardsRow.columnName('processedAt'), '<', cutoff.toSQL() as string);

    const affectedQueueLogIds = new Set<number>();

    for (const row of stuckRows) {
      row.processingStatus = 'FAILED';
      row.processingError = 'Timed out waiting for reward-service acknowledgement';
      row.processedAt = DateTime.local();
      await row.save();
      affectedQueueLogIds.add(row.dcbEarnedRewardsQueueLogId);
    }

    for (const queueLogId of affectedQueueLogIds) {
      await DcbEarnedRewardsQueue.finalizeIfComplete(queueLogId);
    }

    this.logger.info(
      `Timed out ${stuckRows.length} row(s) across ${affectedQueueLogIds.size} file(s) older than ${
        this.timeoutMinutes ?? 30
      } minutes`,
    );
  }
}
