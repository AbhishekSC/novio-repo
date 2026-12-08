import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import CustomerReward from '#models/customer_reward';
import { RewardsStatusEnum } from '#contracts/enums/vouchers';
import logger from '@adonisjs/core/services/logger';

export type PaymentRefundConfirmedKafkaPayloadType = {
  rewardsTransactionId: number;
};

// novio-api only reports "Airpay confirmed a refund" here — this handler
// owns the decision of what that means for the reward: a CustomerReward
// existing for this rewardsTransactionId means a voucher was genuinely
// assigned, so it's a real in-progress refund; otherwise nothing was ever
// assigned, so it's really a cancel (HOLD released). Faithful port of the
// decision AirpayService.ts used to make locally, now made here where the
// authoritative CustomerReward data actually lives.
export class PaymentRefundConfirmedHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.PAYMENT_REFUND_CONFIRMED;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as PaymentRefundConfirmedKafkaPayloadType;
    if (!payload.rewardsTransactionId) {
      return true;
    }

    try {
      const customerReward = await CustomerReward.findBy('rewardTransactionId', payload.rewardsTransactionId);

      if (customerReward) {
        customerReward.status = RewardsStatusEnum.REFUND_INITIATED;
        await customerReward.save();
        await RewardsBurnTransactionService.markCompletedTransactionRefundInitiated(payload.rewardsTransactionId);
      } else {
        await RewardsBurnTransactionService.cancelRewardTransaction(payload.rewardsTransactionId);
      }
      return true;
    } catch (error) {
      logger.error(
        { err: error, rewardsTransactionId: payload.rewardsTransactionId },
        `Error processing PaymentRefundConfirmedHandler for rewardsTransactionId: ${payload.rewardsTransactionId}`,
      );
      return false;
    }
  }
}
