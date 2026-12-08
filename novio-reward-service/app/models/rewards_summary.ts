import { BaseModel, beforeSave, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { RewardsSummaryStatusEnum, RewardsSummaryTypeEnum } from '#contracts/enums/rewards';

export default class RewardsSummary extends BaseModel {
  public static readonly table = 'tbl_rewards_summary';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare type: RewardsSummaryTypeEnum;

  // Plain varchar in the real system too — most rows hold a RewardsSourceEnum
  // value (SBM/UPI/DCB/IOB), but Promo buckets store a free-text label
  // ("Refer and Earn", "Milestone Bonus") in this same column.
  @column()
  declare source: string | null;

  @column()
  declare coins: number;

  @column()
  declare hold: number;

  @column()
  declare spent: number;

  @column()
  declare balance: number;

  @column()
  declare status: RewardsSummaryStatusEnum | null;

  @column.dateTime()
  declare startDate: DateTime | null;

  @column.dateTime()
  declare endDate: DateTime | null;

  // Original customer-api row id, set only by the one-time historical backfill.
  @column()
  declare legacyId: number | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  @beforeSave()
  static async recalculateBalance(model: RewardsSummary): Promise<void> {
    model.balance = (model.coins ?? 0) - (model.hold ?? 0) - (model.spent ?? 0);

    // Faithful port of the original RewardsSummary model's own @beforeSave
    // hook, dropped during migration — promotional buckets never flipped to
    // UTILIZED here, so a fully-spent promo bucket stayed ACTIVE until the
    // expiry cron (which has no idea it's already fully used) marked it
    // EXPIRED instead, double-logging it and leaving a refund into it
    // unredeemable.
    if (model.type === RewardsSummaryTypeEnum.PROMOTIONAL) {
      if (model.coins === model.spent) {
        model.status = RewardsSummaryStatusEnum.UTILIZED;
      } else if (model.coins > model.spent && model.status !== RewardsSummaryStatusEnum.EXPIRED) {
        model.status = RewardsSummaryStatusEnum.ACTIVE;
      }
    }
  }
}
