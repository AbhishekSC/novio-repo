import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm';
import type { BelongsTo } from '@adonisjs/lucid/types/relations';
import { DateTime } from 'luxon';
import RewardsTransaction from '#models/rewards_transaction';

export default class EarnedRewardsQueueLog extends BaseModel {
  public static readonly table = 'tbl_earned_rewards_queue_logs';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number | null;

  @column()
  declare rewardTransactionId: number | null;

  @column()
  declare sourceRewardsQueueLogId: number | null;

  @column()
  declare source: string;

  // the real idempotency key — bankRef/txnId. UPI's own upstream event has no dedup
  // key at all, so this is enforced here (unique constraint at the DB level), not inherited.
  @column()
  declare sourceReference: string;

  @column()
  declare payload: Record<string, unknown>;

  @column.dateTime()
  declare rewardsEarnedDate: DateTime | null;

  @column()
  declare processed: boolean;

  @column.dateTime()
  declare processedAt: DateTime | null;

  @column()
  declare error: boolean;

  @column.dateTime()
  declare errorAt: DateTime | null;

  @column()
  declare errorDetails: Record<string, unknown> | null;

  @column()
  declare retryCount: number;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  @belongsTo(() => RewardsTransaction, { foreignKey: 'rewardTransactionId' })
  declare rewardTransaction: BelongsTo<typeof RewardsTransaction>;
}
