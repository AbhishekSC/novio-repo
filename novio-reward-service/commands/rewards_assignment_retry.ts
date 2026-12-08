import { BaseCommand, flags } from '@adonisjs/core/ace';
import RewardsAssignmentQueueLog from '#models/rewards_assignment_queue_log';
import { RewardsAssignmentStatusEnum } from '#contracts/enums/vouchers';
import VoucherAssignmentService from '#services/voucher_assignment_service';

const MAX_REWARDS_ASSIGNMENT_RETRY_COUNT = 5;

enum RewardsAssignmentRetryStepEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  FAILED = 'FAILED',
}

// Faithful port of customer-api's commands/RewardsAssignmentRetry.ts
// (`rewards:assignment-retry`) — the queue-log table and the assignment
// worker both live here now, so this cron runs entirely in-process, no HTTP
// needed. Any external cron/k8s schedule that used to run this command in
// customer-api needs to be repointed at this command in reward-service.
export default class RewardsAssignmentRetry extends BaseCommand {
  public static commandName = 'rewards:assignment-retry';
  public static description = 'Retry rewards assignment for customer rewards where assignment previously failed';
  public static options = { startApp: true };

  @flags.string({ description: 'Step for retrying rewards assignment' })
  declare step: string;

  public async run(): Promise<void> {
    const rewardsAssignmentQueues = await RewardsAssignmentQueueLog.query()
      .select(['id', 'retryCount'])
      .if(!this.step, (query) => {
        query.where('assignmentStatus', RewardsAssignmentStatusEnum.FAILED);
        query.andWhere('error', true);
        query.whereRaw(`"created_at" BETWEEN NOW() - INTERVAL '30 MINUTES' AND NOW() - INTERVAL '5 MINUTE'`);
      })
      .if(this.step === RewardsAssignmentRetryStepEnum.IN_PROGRESS, (query) => {
        query.where('assignmentStatus', RewardsAssignmentStatusEnum.IN_PROGRESS);
        query.andWhere('processed', false);
        query.whereRaw(`"created_at" BETWEEN NOW() - INTERVAL '3 HOURS' AND NOW() - INTERVAL '2 HOURS'`);
      })
      .andWhereRaw(`"retry_count" <= ${MAX_REWARDS_ASSIGNMENT_RETRY_COUNT}`);

    for (const rewardsAssignmentQueue of rewardsAssignmentQueues) {
      await VoucherAssignmentService.retryAssignment(rewardsAssignmentQueue.id);
    }
  }
}
