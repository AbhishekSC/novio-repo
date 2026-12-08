import { KafkaTopic } from '../contract/enum';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';
import { DateTime } from 'luxon';
import DcbEarnedRewardsRow from 'App/Models/DcbEarnedRewardsRow';
import DcbEarnedRewardsQueue from 'App/Queues/DcbEarnedRewardsQueue';
import KafkaRetryService from '../KafkaRetryService';

// reward-service's per-row confirmation that it actually attempted (and
// succeeded/failed) the DCB earn credit for a row DcbEarnedRewardsQueue
// forwarded. Only this handler moves a row out of AWAITING_REWARD_SERVICE_ACK
// into its final PROCESSED/FAILED state — a successful Kafka publish of the
// forward message was never proof the credit itself happened.
export type DcbEarnAckPayloadType = {
  rowId: number;
  dcbTransactionId: string;
  dcbEntityId: string;
  success: boolean;
  errorMessage?: string;
};

export class DcbEarnAckConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.DCB_EARN_ACK;

  public async process(payload: Record<string, unknown>): Promise<boolean> {
    const { rowId, success, errorMessage } = payload as DcbEarnAckPayloadType;

    try {
      const row = await DcbEarnedRewardsRow.find(rowId);
      if (!row) {
        // Nothing to reconcile against (stale ack for a row that no longer
        // exists) — not a processing failure, just ack the message.
        return true;
      }

      // Last-write-wins: a success ack is always authoritative (a Kafka-level
      // retry can succeed after an earlier failure ack already landed); a
      // failure ack never downgrades a row a later success already finalized.
      if (!success && row.processingStatus === 'PROCESSED') {
        return true;
      }

      row.processingStatus = success ? 'PROCESSED' : 'FAILED';
      row.processingError = success ? '' : errorMessage ?? 'reward-service reported failure';
      row.processedAt = DateTime.local();
      await row.save();

      await DcbEarnedRewardsQueue.finalizeIfComplete(row.dcbEarnedRewardsQueueLogId);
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
