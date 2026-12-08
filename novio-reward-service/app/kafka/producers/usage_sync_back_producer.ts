import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import { type RewardsSourceEnum } from '#contracts/enums/rewards';
import logger from '@adonisjs/core/services/logger';

export type UsageSyncBackPayloadType = {
  customerId: number;
  source: RewardsSourceEnum;
  coinsSpent: number;
  rewardTransactionId: number;
  voucherId?: string;
  // DCB-specific — novio-api's own SFTP-upload job needs this to write its
  // own tbl_dcb_burn_rewards_rows entry; that table stays novio-api's, not ours.
  entityId?: string;
  // Only set for the Airpay auto-assigned-reward flow, where reward-service
  // already has its own real CustomerReward row in hand at this exact
  // moment — carried across so novio-api's DcbBurnRewardsRow.customerRewardId
  // can reference it without trying (and always failing) to look it up in
  // its own, no-longer-written-to CustomerReward table. Undefined for a
  // plain voucher purchase, exactly like before migration.
  customerRewardId?: number;
};

class UsageSyncBackProducer extends BaseKafkaProducer {
  public async send(payload: UsageSyncBackPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.USAGE_SYNC_BACK, { event: 'usage_sync', ...payload });
    } catch (error) {
      logger.error(
        { err: error, payload, rewardTransactionId: payload.rewardTransactionId },
        'CRITICAL: Failed to publish usage sync-back event — CA coin summary will be stale until manual reconciliation',
      );
    }
  }
}

export default new UsageSyncBackProducer();
