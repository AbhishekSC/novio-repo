import Customer from 'App/Models/Customer';
import { KafkaTopic } from '../contract/enum';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';
import RewardServiceUpiEarnForwardProducer from 'App/Kafka/Producers/RewardServiceUpiEarnForwardProducer';
import Utils from 'App/Utils/Utils';
import KafkaRetryService from '../KafkaRetryService';
import { OliveUserTransactionType } from 'Contracts/enums/OliveUpi';
import { RewardsTransactionPurposeEnum } from 'Contracts/enums/Rewards';
import { ConsumerRetryMetaType } from 'App/Models/KafkaConsumerRetry';

export type NovioUpiRewardParamsType = {
  novioCode: string;
  txnId: string;
  novioCoins: number;
  userType: OliveUserTransactionType;
  transactionPurpose: RewardsTransactionPurposeEnum;
  coinsLimit: number;
  retryCount?: number;
  meta?: ConsumerRetryMetaType;
};

export class UpiTransactionRewardConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.UPI.NOVIO_UPI_REWARDS;

  public async errorHandler(error: string, payload: NovioUpiRewardParamsType): Promise<void> {
    await KafkaRetryService.recordFailure({
      novioCode: payload.novioCode,
      topic: this.topic,
      payload,
      error,
    });
  }

  private isValidPayload(payload: Record<string, unknown>): payload is NovioUpiRewardParamsType {
    return (
      typeof payload.novioCode === 'string' &&
      payload.novioCode.length > 0 &&
      typeof payload.txnId === 'string' &&
      payload.txnId.length > 0 &&
      typeof payload.novioCoins === 'number' &&
      Number.isFinite(payload.novioCoins) &&
      payload.novioCoins > 0 &&
      Object.values(OliveUserTransactionType).includes(payload.userType as OliveUserTransactionType)
    );
  }

  public async process(data: NovioUpiRewardParamsType): Promise<boolean> {
    const { retryCount, meta, ...payload } = data;
    try {
      if (!this.isValidPayload(payload)) {
        throw new Error('Invalid reward event payload');
      }

      const customer = await Customer.findOneBy({ code: payload.novioCode });
      if (!customer) {
        throw new Error(`Customer not found for code: ${payload.novioCode}`);
      }
      // Coin-ledger crediting has migrated to novio-reward-service; this
      // handler keeps only the customer-domain lookup (novioCode -> customerId)
      // and forwards the same payload the local credit method used to take.
      await RewardServiceUpiEarnForwardProducer.send({
        customerId: customer.id,
        upiTransactionId: payload.txnId,
        novioCoins: payload.novioCoins,
        userType: payload.userType,
        transactionPurpose: payload.transactionPurpose,
        coinsLimit: payload.coinsLimit,
      });
      return true;
    } catch (error) {
      await this.errorHandler(Utils.collectionToString(error as Record<string, unknown>), {
        ...data,
        retryCount,
        meta,
      });
      return false;
    }
  }
}
