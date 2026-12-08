import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

// enum RewardsAssignmentRetryStepEnum {
//   IN_PROGRESS = 'IN_PROGRESS',
//   FAILED = 'FAILED',
// }
export default class RewardsAssignmentRetry extends BaseCommand {
  /**
   * Command name is used to run the command
   */
  public static commandName = 'rewards:assignment-retry';

  @flags.string({ description: 'Step for retrying rewards assignment' })
  public step: string;

  /**
   * Command description is displayed in the "help" output
   */
  public static description = 'Retry rewards assignment for customer rewards where assignment previously failed';

  public static settings = {
    /**
     * Set the following value to true, if you want to load the application
     * before running the command. Don't forget to call `node ace generate:manifest`
     * afterwards.
     */
    loadApp: true,

    /**
     * Set the following value to true, if you want this command to keep running until
     * you manually decide to exit the process. Don't forget to call
     * `node ace generate:manifest` afterwards.
     */
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  // tbl_rewards_assignment_queue_logs and the assignment worker have both
  // migrated to novio-reward-service, which has its own faithful port of
  // this exact command (same commandName: `rewards:assignment-retry`,
  // commands/rewards_assignment_retry.ts). Any external cron/k8s schedule
  // that used to run this command in customer-api needs to be repointed at
  // reward-service instead — this copy is kept only so the command doesn't
  // silently vanish from customer-api's ace command list, and now no-ops.
  public async run(): Promise<void> {
    this.logger.warning(
      'rewards:assignment-retry has migrated to novio-reward-service — repoint the scheduler there. This copy no-ops.',
    );
    /*
    const rewardsAssignmentQueues = await RewardsAssignmentQueueLog.query()
      .select([RewardsAssignmentQueueLog.columnName('id'), RewardsAssignmentQueueLog.columnName('retryCount')])
      .if(!this.step, (query) => {
        query.where(RewardsAssignmentQueueLog.columnName('assignmentStatus'), RewardsAssignmentStatusEnum.FAILED);
        query.andWhere(RewardsAssignmentQueueLog.columnName('error'), true);
        query.whereRaw(
          `${RewardsAssignmentQueueLog.queryColumn(
            'createdAt',
          )}  BETWEEN NOW() - INTERVAL '30 MINUTES' AND NOW() - INTERVAL '5 MINUTE'`,
        );
      })
      .if(this.step === RewardsAssignmentRetryStepEnum.IN_PROGRESS, (query) => {
        query.where(RewardsAssignmentQueueLog.columnName('assignmentStatus'), RewardsAssignmentStatusEnum.IN_PROGRESS);
        query.andWhere(RewardsAssignmentQueueLog.columnName('processed'), false);
        query.whereRaw(
          `${RewardsAssignmentQueueLog.queryColumn(
            'createdAt',
          )}  BETWEEN NOW() - INTERVAL '3 HOURS' AND NOW() - INTERVAL '2 HOURS'`,
        );
      })
      .andWhereRaw(`${RewardsAssignmentQueueLog.queryColumn('retryCount')} <= ${MAX_REWARDS_ASSIGNMENT_RETRY_COUNT}`);

    for (const rewardsAssignmentQueue of rewardsAssignmentQueues) {
      await RewardsAssignmentQueue.retry({ rewardsAssignmentQueueLogId: rewardsAssignmentQueue.id });
      await RewardsAssignmentQueueLog.updateOneBy(
        {
          id: rewardsAssignmentQueue.id,
        },
        {
          retryCount: rewardsAssignmentQueue.retryCount + 1,
        },
      );
    }
    */
  }
}
