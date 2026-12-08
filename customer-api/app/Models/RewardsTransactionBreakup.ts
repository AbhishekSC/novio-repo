import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import RewardsTransaction from './RewardsTransaction';
import RewardsSummary from './RewardsSummary';

export default class RewardsTransactionBreakup extends BaseNumberIdModel {
  public static table = 'tbl_rewards_transaction_breakups';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public rewardsTransactionId: number;

  @column()
  public rewardsSummaryId: number;

  @column()
  public coins: number;

  @column()
  public refundedCoins: number;

  @column()
  public isDeleted: boolean;

  @belongsTo(() => RewardsTransaction)
  public rewardsTransaction: BelongsTo<typeof RewardsTransaction>;

  @belongsTo(() => RewardsSummary)
  public rewardsSummary: BelongsTo<typeof RewardsSummary>;
}
