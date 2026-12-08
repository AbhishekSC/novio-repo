import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { type RewardsTransactionPurposeEnum, type UserTransactionType } from '#contracts/enums/upi';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import MonitoringService from '#services/monitoring_service';

export type NovioUpiRewardParamsType = {
  novioCode: string;
  txnId: string;
  novioCoins: number;
  userType: UserTransactionType;
  transactionPurpose: RewardsTransactionPurposeEnum;
  coinsLimit: number;
};

class NovioUpiRewardProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.UPI.NOVIO_UPI_REWARDS];
  }

  private async storeError(error: unknown, options: NovioUpiRewardParamsType): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.NOVIO_UPI_SERVICE,
      error: error,
      responseTime: 0,
      status: 'error',
      novioCode: options?.novioCode || '',
      payload: options,
      response: {},
    });
  }

  public async send(options: NovioUpiRewardParamsType): Promise<void> {
    try {
      await this.publish(KafkaTopic.UPI.NOVIO_UPI_REWARDS, options);
    } catch (error) {
      await this.storeError(error, options);
    }
  }

  public async retry(options: NovioUpiRewardParamsType): Promise<void> {
    await this.send(options);
  }
}

export default new NovioUpiRewardProducer();
