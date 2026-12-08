import { inject } from '@adonisjs/core';
import { LucidBaseRepository } from '#repositories/lucid/lucid_base_repository';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';

// eslint-disable-next-line @typescript-eslint/naming-convention
export interface IRewardsTransactionBreakupRepository
  extends InstanceType<typeof LucidBaseRepository<RewardsTransactionBreakup>> {}

@inject()
export default class RewardsTransactionBreakupRepository
  extends LucidBaseRepository<RewardsTransactionBreakup>
  implements IRewardsTransactionBreakupRepository
{
  constructor() {
    super(RewardsTransactionBreakup);
  }
}
