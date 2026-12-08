import { column } from '@ioc:Adonis/Lucid/Orm';
import { afterSave, afterDelete } from '@ioc:Adonis/Lucid/Orm';
import RewardBlockListSyncProducer from 'App/Kafka/Producers/RewardBlockListSyncProducer';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class RewardRedemptionBlockList extends BaseNumberIdModel {
  public static table = 'tbl_reward_redemption_block_lists';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public reason: string;

  @afterSave()
  public static async syncToRewardServiceOnSave(blockList: RewardRedemptionBlockList) {
    RewardBlockListSyncProducer.sendWithRetry({
      customerId: blockList.customerId,
      reason: blockList.reason,
      isDeleted: false,
    }).catch(() => {});
  }

  @afterDelete()
  public static async syncToRewardServiceOnDelete(blockList: RewardRedemptionBlockList) {
    RewardBlockListSyncProducer.sendWithRetry({
      customerId: blockList.customerId,
      reason: blockList.reason,
      isDeleted: true,
    }).catch(() => {});
  }
}
