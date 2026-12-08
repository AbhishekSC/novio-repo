import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import RewardsSubTransaction from '#models/rewards_sub_transaction';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IRewardsSubTransactionRepository
  extends InstanceType<typeof LucidBaseRepository<RewardsSubTransaction>> {}

@inject()
export default class RewardsSubTransactionRepository
  extends LucidBaseRepository<RewardsSubTransaction>
  implements IRewardsSubTransactionRepository
{
  constructor() {
    super(RewardsSubTransaction);
  }
}
