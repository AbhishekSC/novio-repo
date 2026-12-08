import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';
import { OliveUserTransactionType } from 'Contracts/enums/OliveUpi';
import { RewardsTransactionPurposeEnum } from 'Contracts/enums/Rewards';

export type RewardServiceUpiEarnForwardPayloadType = {
  customerId: number;
  novioCoins: number;
  userType: OliveUserTransactionType;
  upiTransactionId: string;
  transactionPurpose: RewardsTransactionPurposeEnum;
  coinsLimit: number;
};

class RewardServiceUpiEarnForwardProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.UPI_EARN_FORWARD];
  }

  public async send(payload: RewardServiceUpiEarnForwardPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.UPI_EARN_FORWARD, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
    }
  }
}

export default new RewardServiceUpiEarnForwardProducer();
