import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';

// The reply half of USAGE_SYNC_BACK — reward-service asks "please tell the
// bank this customer spent coins" (event: usage_sync); this reports back
// "here's whether that actually succeeded" (event: sync_result), so
// reward-service's own CustomerReward.isSbmCoinUsageSynced/
// isDcbCoinUsageSynced can reflect the real outcome instead of never being
// set at all. Shares USAGE_SYNC_BACK rather than a dedicated topic, per the
// event-discriminator design agreed on.
export type UsageSyncResultPayloadType = {
  source: RewardsSourceEnum;
  rewardTransactionId: number;
  synced: boolean;
};

class UsageSyncResultProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.USAGE_SYNC_BACK];
  }

  public async send(payload: UsageSyncResultPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.USAGE_SYNC_BACK, { event: 'sync_result', ...payload });
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending usage sync result' });
    }
  }
}

export default new UsageSyncResultProducer();
