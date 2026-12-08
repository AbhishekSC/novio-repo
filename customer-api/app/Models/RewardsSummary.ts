import BaseNumberIdModel from './BaseNumberIdModel';
import { beforeSave, BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { RewardsSummaryStatusEnum, RewardsSummaryTypeEnum } from 'Contracts/enums/Rewards';
import { DateTime } from 'luxon';
import Customer from './Customer';

export default class RewardsSummary extends BaseNumberIdModel {
  public static table = 'tbl_rewards_summary';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public type: RewardsSummaryTypeEnum;

  @column()
  public source: string;

  @column()
  public coins: number;

  @column()
  public hold: number;

  @column()
  public spent: number;

  @column()
  public balance: number;

  @column()
  public status: RewardsSummaryStatusEnum;

  @column()
  public startDate: DateTime;

  @column()
  public endDate: DateTime;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @beforeSave()
  public static async beforeSave(model: RewardsSummary): Promise<void> {
    model.balance = model.coins - (model.hold || 0) - (model.spent || 0);
    if (model.type === RewardsSummaryTypeEnum.PROMOTIONAL) {
      if (model.coins === model.spent) {
        model.status = RewardsSummaryStatusEnum.UTILIZED;
      } else if (model.coins > model.spent && model.status !== RewardsSummaryStatusEnum.EXPIRED) {
        model.status = RewardsSummaryStatusEnum.ACTIVE;
      }
    }
  }
}
