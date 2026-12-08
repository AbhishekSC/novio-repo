import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { VelocityLevelEnum, VelocityReasonEnum, VelocityTimeframeEnum } from 'Contracts/enums/Rewards';

export default class RewardsVelocityLog extends BaseNumberIdModel {
  public static table = 'tbl_rewards_velocity_logs';

  @column()
  public customerId: number;

  @column()
  public voucherId: string;

  @column()
  public level: VelocityLevelEnum;

  @column()
  public reason: VelocityReasonEnum;

  @column()
  public timeframe: VelocityTimeframeEnum;

  @column()
  public limit: number;

  @column()
  public count: number;
}
