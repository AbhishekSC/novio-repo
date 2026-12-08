import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import { RewardMilestoneDataType, RewardMilestoneTierEnum } from './RewardMilestone';

export default class RewardMilestoneHistory extends BaseNumberIdModel {
  public static table = 'tbl_reward_milestone_history';

  @column()
  public customerId: number;

  @column()
  public tier: RewardMilestoneTierEnum;

  @column()
  public isPromoCoinsAdded: boolean;

  @column()
  public isCompleted: boolean;

  @column()
  public milestoneCreationDate?: DateTime;

  @column()
  public milestones: {
    data: RewardMilestoneDataType[];
  };

  @column()
  public earned: number;
}
