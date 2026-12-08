import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';
import { RewardsSourceEnum, RewardsTransactionPurposeEnum, RewardsTransactionTypeEnum } from 'Contracts/enums/Rewards';

export type RewardServiceEarnCreditPayloadType = {
  customerId: number;
  source: RewardsSourceEnum;
  coins: number;
  type: RewardsTransactionTypeEnum;
  purpose: RewardsTransactionPurposeEnum;
  earnedDate: string;
  // Dedup key for reward-service's EarnedRewardsQueueLog (unique on
  // source+sourceReference) — lets EARN_CREDIT be safely redelivered/retried
  // without double-crediting the same underlying event.
  sourceReference: string;
  // Lets reward-service's ack (EARN_ACK) tell the right local
  // EarnedRewardsQueueLog row which outcome to record.
  earnedRewardsQueueLogId: number;
};

class RewardServiceEarnCreditProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.EARN_CREDIT];
  }

  // Must throw on failure — IobWebhookQueue needs to know a publish genuinely
  // didn't happen, same fix already applied to the DCB earn producer.
  public async send(payload: RewardServiceEarnCreditPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.EARN_CREDIT, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
      throw error;
    }
  }
}

export default new RewardServiceEarnCreditProducer();
