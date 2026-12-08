import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type RewardBlockListPayloadType = {
  customerId: number;
  reason: string;
  isDeleted: boolean; // Tells the consumer whether to insert or delete
};

class RewardBlockListSyncProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.REWARD_BLOCK_LIST_SYNC];
  }

  public async sendWithRetry(payload: RewardBlockListPayloadType): Promise<void> {
    let attempts = 0;
    const maxRetries = 5;

    while (attempts < maxRetries) {
      try {
        await this.publish(KafkaTopic.REWARDS.REWARD_BLOCK_LIST_SYNC, payload);
        return;
      } catch (error) {
        attempts++;
        if (attempts >= maxRetries) {
          Event.emit('log-object', { 
            error, 
            context: 'kafka', 
            message: `Permanently failed to sync blocklist for customer ${payload.customerId} after ${maxRetries} retries.` 
          });
          return;
        }
        const backoffMs = Math.pow(2, attempts - 1) * 1000;
        await new Promise(resolve => setTimeout(resolve, backoffMs));
      }
    }
  }
}

export default new RewardBlockListSyncProducer();
