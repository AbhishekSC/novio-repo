import { KafkaTopic } from '../contract/enum';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';
import EarnedRewardsService from 'App/Services/EarnedRewardsService';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';
import KafkaRetryService from '../KafkaRetryService';

// The customer-api side of the loop novio-reward-service's UsageSyncBackProducer
// was built for back when BURN was still fully local — until now, nothing
// consumed it. Fires the real bank burn-sync call (SBM live API / DCB file
// row) that used to happen inline inside completeRewardPurchaseTransaction.
export type RewardUsageSyncBackPayloadType = {
  customerId: number;
  source: RewardsSourceEnum;
  coinsSpent: number;
  rewardTransactionId: number;
  voucherId?: string;
  entityId?: string;
  // Only set for the Airpay auto-assigned-reward flow — reward-service's own
  // real CustomerReward.id, carried across since novio-api no longer has a
  // local CustomerReward table to look this up from. Undefined for a plain
  // voucher purchase, same as before migration.
  customerRewardId?: number;
};

export class RewardUsageSyncBackConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.USAGE_SYNC_BACK;

  public async process(payload: Record<string, unknown>): Promise<boolean> {
    // This topic now also carries novio-api's own sync_result replies
    // (UsageSyncResultProducer) — ignore those here, they're for
    // reward-service, not for this handler.
    if (payload.event === 'sync_result') {
      return true;
    }

    try {
      await EarnedRewardsService.syncCoinBurnFromRewardService(payload as RewardUsageSyncBackPayloadType);
      return true;
    } catch (error) {
      await KafkaRetryService.recordFailure({
        topic: this.topic,
        payload,
        error,
      });
      return false;
    }
  }
}
