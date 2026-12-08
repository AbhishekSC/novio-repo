import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type RewardBurnCancelPayloadType = {
  rewardsTransactionId: number;
  customerId?: number;
  transactionId?: number;
  isReprocess?: boolean;
};

class RewardBurnCancelProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.BURN_CANCEL];
  }

  public async send(payload: RewardBurnCancelPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.BURN_CANCEL, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to reward burn cancel queue' });
    }
  }
}

export default new RewardBurnCancelProducer();
