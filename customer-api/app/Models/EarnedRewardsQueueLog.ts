import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';
import { SbmEarnedCoinTransactionsType } from 'App/Services/EarnedRewardsService';

export default class EarnedRewardsQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_earned_rewards_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public rewardTransactionId: number;

  @column()
  public sourceRewardsQueueLogId: number;

  @column()
  public source: RewardsSourceEnum;

  @column()
  public payload: SbmEarnedCoinTransactionsType | Record<string, unknown>;

  @column()
  public rewardsEarnedDate: Date;

  @column()
  public processed: boolean;

  // Set once the forward to reward-service publishes successfully; cleared
  // once its real ack (EARN_ACK) arrives and processed/error reflect the
  // actual outcome. A row stuck here past the timeout sweep's window gets
  // flipped to error=true so the existing rewards:earned-rewards-retry
  // command can pick it up.
  @column()
  public awaitingRewardServiceAck: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: Record<string, unknown>;

  @column()
  public retryCount: number;
}
