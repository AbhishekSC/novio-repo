import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import logger from '@adonisjs/core/services/logger';

export type BurnCancelKafkaPayloadType = {
  rewardsTransactionId: number;
  isReprocess?: boolean;
};

export class BurnCancelHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.BURN_CANCEL;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as BurnCancelKafkaPayloadType;
    if (!payload.rewardsTransactionId) {
      return true;
    }

    try {
      await RewardsBurnTransactionService.cancelRewardTransaction(
        payload.rewardsTransactionId,
        payload.isReprocess ?? false,
      );
      return true;
    } catch (error) {
      logger.error(
        { err: error, rewardsTransactionId: payload.rewardsTransactionId },
        `Error processing BurnCancelHandler for rewardsTransactionId: ${payload.rewardsTransactionId}`,
      );
      return false;
    }
  }
}
