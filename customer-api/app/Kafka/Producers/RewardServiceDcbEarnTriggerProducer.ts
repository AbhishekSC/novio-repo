import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type RewardServiceDcbEarnTriggerPayloadType = {
  customerId: number;
  earnedDate: string;
  coins: number;
  dcbTransactionId: string;
  dcbEntityId: string;
  // Lets reward-service's ack (DCB_EARN_ACK) tell DcbEarnedRewardsQueue
  // exactly which DcbEarnedRewardsRow to finalize.
  rowId: number;
  meta: Record<string, unknown>;
};

class RewardServiceDcbEarnTriggerProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.DCB_EARN_TRIGGER];
  }

  // Unlike most earn producers, this one must throw on failure — the caller
  // (DcbEarnedRewardsQueue) needs to know the publish itself didn't succeed
  // so it marks the row FAILED locally instead of "awaiting reward-service
  // ack" for a message that never actually reached the broker.
  public async send(payload: RewardServiceDcbEarnTriggerPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.DCB_EARN_TRIGGER, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
      throw error;
    }
  }
}

export default new RewardServiceDcbEarnTriggerProducer();
