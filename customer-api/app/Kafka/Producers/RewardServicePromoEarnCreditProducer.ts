import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type RewardServicePromoEarnCreditPayloadType = {
  customerId: number;
  coins: number;
  source: string;
  startDate: string;
  endDate: string;
  displayMessage?: string;
  meta?: Record<string, unknown>;
  // Per-grant idempotency key — referral transaction id, promo-upload row
  // id, or milestone id+tier, depending on caller.
  sourceReference?: string;
};

class RewardServicePromoEarnCreditProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.PROMO_EARN_CREDIT];
  }

  // Must throw on failure — callers need to know the publish itself didn't
  // succeed, same fix already applied to the other earn producers.
  public async send(payload: RewardServicePromoEarnCreditPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.PROMO_EARN_CREDIT, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
      throw error;
    }
  }
}

export default new RewardServicePromoEarnCreditProducer();
