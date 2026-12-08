import { KafkaTopic } from '../contract/enum';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';
import { DateTime } from 'luxon';
import ReferEarnCoinsProcessQueueLog from 'App/Models/ReferEarnCoinsProcessQueueLog';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import PromotionalCoinUpdateRow from 'App/Models/PromotionalCoinUpdateRow';
import RewardMilestone from 'App/Models/RewardMilestone';
import KafkaRetryService from '../KafkaRetryService';

// reward-service's confirmation that it actually attempted (and
// succeeded/failed) a PROMO_EARN_CREDIT grant — shared by all three real
// callers of that topic (referral earn, admin promo-coin upload, milestone
// bonus). Routed by the sourceReference prefix each caller already sends
// for idempotency, since PROMO_EARN_CREDIT has no other common identifier.
// Only this handler moves a row out of its awaiting-ack state into its
// final processed/error state — a successful Kafka publish of the forward
// message was never proof the credit itself happened.
export type PromoEarnAckPayloadType = {
  sourceReference: string;
  customerId: number;
  success: boolean;
  errorMessage?: string;
};

export class PromoEarnAckConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.PROMO_EARN_ACK;

  public async process(payload: Record<string, unknown>): Promise<boolean> {
    const { sourceReference, success, errorMessage } = payload as PromoEarnAckPayloadType;

    try {
      if (sourceReference?.startsWith('referral-')) {
        await this.handleReferral(sourceReference, success, errorMessage);
      } else if (sourceReference?.startsWith('promo-upload-')) {
        await this.handlePromoUpload(sourceReference, success, errorMessage);
      } else if (sourceReference?.startsWith('milestone-')) {
        await this.handleMilestone(sourceReference, success);
      }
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

  private async handleReferral(sourceReference: string, success: boolean, errorMessage?: string): Promise<void> {
    const referralEarnTransactionId = Number(sourceReference.slice('referral-'.length));

    const log = await ReferEarnCoinsProcessQueueLog.query()
      .where('referralEarnTransactionId', referralEarnTransactionId)
      .first();
    if (!log) {
      return;
    }

    // Last-write-wins: a success ack is always authoritative; a failure ack
    // never downgrades a row a later success already finalized.
    if (!success && log.processed) {
      return;
    }

    await ReferEarnCoinsProcessQueueLog.validateUpdate(log.id, {
      awaitingRewardServiceAck: false,
      processed: success,
      processedAt: success ? DateTime.now() : undefined,
      error: !success,
      errorAt: success ? undefined : DateTime.now(),
      errorDetails: success ? undefined : errorMessage ?? 'reward-service reported failure',
    });

    if (success) {
      await ReferralRewardTransaction.validateUpdate(referralEarnTransactionId, {
        novioCoinProcessed: true,
      });
    }
  }

  private async handlePromoUpload(sourceReference: string, success: boolean, errorMessage?: string): Promise<void> {
    const rowId = Number(sourceReference.slice('promo-upload-'.length));

    const row = await PromotionalCoinUpdateRow.find(rowId);
    if (!row) {
      return;
    }

    if (!success && row.success) {
      return;
    }

    await PromotionalCoinUpdateRow.validateUpdate(row.id, {
      awaitingRewardServiceAck: false,
      success,
      error: !success,
      response: success ? 'success' : errorMessage ?? 'reward-service reported failure',
    });
  }

  private async handleMilestone(sourceReference: string, success: boolean): Promise<void> {
    const [, milestoneId, targetStr] = sourceReference.split('-');
    const target = Number(targetStr);

    const rewardMilestone = await RewardMilestone.find(Number(milestoneId));
    if (!rewardMilestone) {
      return;
    }

    const milestones = rewardMilestone.milestones?.data ?? [];
    const entry = milestones.find((m) => m.target === target);
    if (!entry || (!success && entry.isBonusGranted)) {
      return;
    }

    entry.awaitingRewardServiceAck = false;
    entry.isBonusGranted = success;

    await RewardMilestone.validateUpdate(rewardMilestone.id, {
      milestones: { data: milestones },
    });
  }
}
