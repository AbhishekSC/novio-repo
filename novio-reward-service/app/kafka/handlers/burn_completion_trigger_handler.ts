import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import logger from '@adonisjs/core/services/logger';

export type BurnCompletionTriggerPayloadType = {
  rewardsTransactionId: number;
};

// convertHoldToSpentTransaction() is already idempotent (a no-op once the
// transaction is already PAYMENT_SUCCESS/COMPLETED) — same safety property
// that already made the old direct-HTTP-call-plus-reconciliation-sweep
// pattern safe to retry. Redelivery of this message is equally safe.
export class BurnCompletionTriggerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.BURN_COMPLETION_TRIGGER;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as BurnCompletionTriggerPayloadType;
    if (!payload.rewardsTransactionId) {
      return true;
    }

    try {
      await RewardsBurnTransactionService.convertHoldToSpentTransaction(payload.rewardsTransactionId);
      return true;
    } catch (error) {
      logger.error(
        { err: error, rewardsTransactionId: payload.rewardsTransactionId },
        `Error processing BurnCompletionTriggerHandler for rewardsTransactionId: ${payload.rewardsTransactionId}`,
      );
      return false;
    }
  }
}
