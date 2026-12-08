import RewardRedemptionBlockList from '#models/reward_redemption_block_list';
import logger from '@adonisjs/core/services/logger';
import { KafkaTopic } from '#contracts/enums/kafka_topic';

export type RewardBlockListPayloadType = {
  customerId: number;
  reason: string;
  isDeleted: boolean;
};

class RewardBlockListSyncHandler {
  public readonly topic = KafkaTopic.REWARDS.REWARD_BLOCK_LIST_SYNC;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as RewardBlockListPayloadType;
    if (!payload.customerId) {
      return true;
    }

    try {
      if (payload.isDeleted) {
        await RewardRedemptionBlockList.query().where('customerId', payload.customerId).delete();
      } else {
        await RewardRedemptionBlockList.updateOrCreate(
          { customerId: payload.customerId },
          { reason: payload.reason || 'Blocked by Admin' },
        );
      }
      return true;
    } catch (error) {
      logger.error({ err: error, customerId: payload.customerId }, 'Failed to process RewardBlockList sync payload');
      throw error;
    }
  }
}

export default new RewardBlockListSyncHandler();
