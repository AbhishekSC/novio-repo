import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type RewardPaymentRefundConfirmedPayloadType = {
  rewardsTransactionId: number;
};

class RewardPaymentRefundConfirmedProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.PAYMENT_REFUND_CONFIRMED];
  }

  public async send(payload: RewardPaymentRefundConfirmedPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.PAYMENT_REFUND_CONFIRMED, payload);
    } catch (error) {
      Event.emit('log-object', {
        error,
        context: 'kafka',
        message: 'Error sending to reward payment refund confirmed queue',
      });
    }
  }
}

export default new RewardPaymentRefundConfirmedProducer();
