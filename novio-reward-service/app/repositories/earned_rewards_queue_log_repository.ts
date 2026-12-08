import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import EarnedRewardsQueueLog from '#models/earned_rewards_queue_log';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IEarnedRewardsQueueLogRepository
  extends InstanceType<typeof LucidBaseRepository<EarnedRewardsQueueLog>> {}

@inject()
export default class EarnedRewardsQueueLogRepository
  extends LucidBaseRepository<EarnedRewardsQueueLog>
  implements IEarnedRewardsQueueLogRepository
{
  constructor() {
    super(EarnedRewardsQueueLog);
  }
}
