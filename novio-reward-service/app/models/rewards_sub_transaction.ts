import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm';
import type { BelongsTo } from '@adonisjs/lucid/types/relations';
import { DateTime } from 'luxon';
import RewardsTransaction from '#models/rewards_transaction';

export type RewardsSubTransactionMetaType = Partial<{
  refundPercentage: number;
  refundAmount: number;
  refundDate: string;
}>;

export default class RewardsSubTransaction extends BaseModel {
  public static readonly table = 'tbl_rewards_sub_transactions';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare bookingTransactionId: number | null;

  @column()
  declare rewardsTransactionId: number;

  @column()
  declare type: string;

  @column()
  declare refundId: string | null;

  @column()
  declare coins: number;

  @column()
  declare purpose: string | null;

  @column()
  declare status: string;

  @column()
  declare balanceBefore: number | null;

  @column()
  declare balanceAfter: number | null;

  @column()
  declare meta: RewardsSubTransactionMetaType | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  @belongsTo(() => RewardsTransaction)
  declare rewardsTransaction: BelongsTo<typeof RewardsTransaction>;
}
