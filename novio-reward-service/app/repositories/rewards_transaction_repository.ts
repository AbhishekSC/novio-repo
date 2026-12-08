import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import RewardsTransaction from '#models/rewards_transaction';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IRewardsTransactionRepository
  extends InstanceType<typeof LucidBaseRepository<RewardsTransaction>> {}

@inject()
export default class RewardsTransactionRepository
  extends LucidBaseRepository<RewardsTransaction>
  implements IRewardsTransactionRepository
{
  constructor() {
    super(RewardsTransaction);
  }
}
