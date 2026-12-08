import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import { RewardsTransactionPurposeEnum } from '#contracts/enums/rewards';
import { OliveUserTransactionType } from '#contracts/enums/olive_upi';
import RewardsTransactionService from '#services/rewards_transaction_service';

// customer-api resolves novioCode -> customerId itself (that lookup stays
// there, it's customer-domain data reward-service doesn't own) and forwards
// this payload after consuming the real upstream novio-upi-rewards-topic.
export type UpiRewardForwardPayloadType = {
  customerId: number;
  novioCoins: number;
  userType: OliveUserTransactionType;
  upiTransactionId: string;
  transactionPurpose: RewardsTransactionPurposeEnum;
  coinsLimit: number;
};

export class UpiRewardHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.UPI_EARN_FORWARD;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as UpiRewardForwardPayloadType;

    await RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction({
      customerId: payload.customerId,
      novioCoins: payload.novioCoins,
      userType: payload.userType,
      upiTransactionId: payload.upiTransactionId,
      transactionPurpose: payload.transactionPurpose,
      coinsLimit: payload.coinsLimit,
    });

    return true;
  }
}
