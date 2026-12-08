import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import RewardsTransactionReprocessQueueLog from '#models/rewards_transaction_reprocess_queue_log';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IRewardsTransactionReprocessQueueLogRepository
  extends InstanceType<typeof LucidBaseRepository<RewardsTransactionReprocessQueueLog>> {}

@inject()
export default class RewardsTransactionReprocessQueueLogRepository
  extends LucidBaseRepository<RewardsTransactionReprocessQueueLog>
  implements IRewardsTransactionReprocessQueueLogRepository
{
  constructor() {
    super(RewardsTransactionReprocessQueueLog);
  }
}
