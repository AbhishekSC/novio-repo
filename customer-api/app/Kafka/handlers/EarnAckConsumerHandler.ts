import { KafkaTopic } from '../contract/enum';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';
import { DateTime } from 'luxon';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';
import KafkaRetryService from '../KafkaRetryService';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';

// reward-service's confirmation that it actually attempted (and
// succeeded/failed) the SBM earn credit for a batch EarnedRewardsQueue
// forwarded. Only this handler moves a row out of
// awaitingRewardServiceAck into its final processed/error state — a
// successful Kafka publish of the forward message was never proof the
// credit itself happened.
export type EarnAckPayloadType = {
  earnedRewardsQueueLogId: number;
  success: boolean;
  errorMessage?: string;
};

export class EarnAckConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.EARN_ACK;

  public async process(payload: Record<string, unknown>): Promise<boolean> {
    const { earnedRewardsQueueLogId, success, errorMessage } = payload as EarnAckPayloadType;

    try {
      const log = await EarnedRewardsQueueLog.find(earnedRewardsQueueLogId);
      if (!log) {
        return true;
      }

      // Last-write-wins: a success ack is always authoritative (a Kafka-level
      // retry on reward-service's side can succeed after an earlier failure
      // ack already landed); a failure ack never downgrades a row a later
      // success already finalized.
      if (!success && log.processed) {
        return true;
      }

      Object.assign(log, {
        awaitingRewardServiceAck: false,
        processed: success,
        processedAt: success ? DateTime.local() : log.processedAt,
        error: !success,
        errorAt: success ? log.errorAt : DateTime.local(),
        errorDetails: success ? log.errorDetails : { error: errorMessage ?? 'reward-service reported failure' },
      });
      await log.save();

      // OnArrival's creditEarnedCoins() forward step — sourceRewardsQueueLogId
      // holds the BookingTransaction id here (generic field, same as IOB using
      // it for iobWebhookLogId). Everything above is unchanged for SBM/IOB.
      if (log.source === RewardsSourceEnum.FLIGHTS) {
        await this.finalizeFlightCoinsEarned(log.sourceRewardsQueueLogId, success);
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

  // BookingTransaction (and its coinsEarnedStatus/timeline) now lives in
  // reward-service — the idempotency check, status flip, and timeline-event
  // write all moved server-side into RewardsReadController.finalizeCoinsEarned,
  // since the local find()/save() here was silently a no-op for any
  // post-migration booking (this ack is the only thing that ever marks a
  // flight booking's coins as CREDITED, so that was a real lost-credit bug).
  private async finalizeFlightCoinsEarned(bookingTransactionId: number, success: boolean): Promise<void> {
    await RewardServiceReadClient.finalizeBookingCoinsEarned(bookingTransactionId, success);
  }
}
