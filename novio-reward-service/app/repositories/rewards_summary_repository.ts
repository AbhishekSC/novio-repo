import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import RewardsSummary from '#models/rewards_summary';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IRewardsSummaryRepository extends InstanceType<typeof LucidBaseRepository<RewardsSummary>> {}

@inject()
export default class RewardsSummaryRepository
  extends LucidBaseRepository<RewardsSummary>
  implements IRewardsSummaryRepository
{
  constructor() {
    super(RewardsSummary);
  }
}
