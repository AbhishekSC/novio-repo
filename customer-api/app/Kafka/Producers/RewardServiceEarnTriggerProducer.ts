import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';

export type RewardServiceEarnTriggerPayloadType = {
  customerId: number;
  source: RewardsSourceEnum;
  earnedDate: string;
  sourceReference: string;
  payload: Record<string, unknown>;
  // Lets reward-service's ack (EARN_ACK) tell EarnedRewardsQueue exactly
  // which EarnedRewardsQueueLog to finalize.
  earnedRewardsQueueLogId: number;
};

class RewardServiceEarnTriggerProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.EARN_TRIGGER];
  }

  // Must throw on failure — the caller needs to know the publish itself
  // didn't succeed, same fix already applied to the DCB/IOB earn producers.
  public async send(payload: RewardServiceEarnTriggerPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.EARN_TRIGGER, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
      throw error;
    }
  }
}

export default new RewardServiceEarnTriggerProducer();
