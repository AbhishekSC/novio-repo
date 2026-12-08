import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export type RewardMilestoneDataType = {
  target: number;
  reward: number;
  isBonusGranted?: boolean;
  // A successful PROMO_EARN_CREDIT publish only means reward-service
  // received it, not that it actually credited the coins — isBonusGranted
  // is only finalized once PromoEarnAckConsumerHandler hears the real
  // outcome back (mirrors the DCB/SBM earn ack fix).
  awaitingRewardServiceAck?: boolean;
};

export enum RewardMilestoneTierEnum {
  TIER_1 = 'TIER_1',
  TIER_2 = 'TIER_2',
  TIER_3 = 'TIER_3',
}

export default class RewardMilestone extends BaseNumberIdModel {
  public static table = 'tbl_reward_milestones';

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
}
