import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';

export type RewardServiceBurnCompletionTriggerPayloadType = {
  rewardsTransactionId: number;
};

// Published only via KafkaOutboxService.tryPublish — unlike RewardBurnCancelProducer's
// bare send() (swallows errors, no outbox), this one only exposes the
// throwing form, so a publish failure is always caught by the outbox retry
// sweep instead of being silently logged and lost.
class RewardServiceBurnCompletionTriggerProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.BURN_COMPLETION_TRIGGER];
  }

  public async publishOrThrow(payload: RewardServiceBurnCompletionTriggerPayloadType): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.BURN_COMPLETION_TRIGGER, payload);
  }
}

export default new RewardServiceBurnCompletionTriggerProducer();
