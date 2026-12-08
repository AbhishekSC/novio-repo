import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm';
import type { BelongsTo } from '@adonisjs/lucid/types/relations';
import { DateTime } from 'luxon';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';

export default class RewardsTransactionBreakup extends BaseModel {
  public static readonly table = 'tbl_rewards_transaction_breakups';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare rewardsTransactionId: number;

  @column()
  declare rewardsSummaryId: number;

  @column()
  declare coins: number;

  @column()
  declare refundedCoins: number | null;

  @column()
  declare isDeleted: boolean;

  // Original customer-api row id, set only by the one-time historical backfill.
  @column()
  declare legacyId: number | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  @belongsTo(() => RewardsTransaction)
  declare rewardsTransaction: BelongsTo<typeof RewardsTransaction>;

  @belongsTo(() => RewardsSummary)
  declare rewardsSummary: BelongsTo<typeof RewardsSummary>;
}
